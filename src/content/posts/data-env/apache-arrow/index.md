---
title: 'Apache Arrow 정리: 열 지향 메모리 포맷과 제로 카피'
published: 2026-12-16
draft: false
description: 'Apache Arrow가 무엇이고 왜 pandas, polars, DuckDB, Spark가 모두 Arrow를 쓰는지, 배열의 버퍼 구조(유효성 비트맵, 오프셋), RecordBatch와 Table, 도구 사이의 제로 카피 변환, Arrow IPC(Feather) 파일과 Parquet의 차이, 메모리 맵, compute와 Dataset을 pyarrow로 직접 실행한 출력과 함께 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 13
tags: ['데이터 엔지니어링', 'Python']
---

pandas 3.0의 기본 문자열 타입, polars의 내부 메모리, DuckDB가 결과를 파이썬으로 넘기는 방식, Spark의 pandas UDF는 모두 **Apache Arrow** 위에 서 있다. 그런데 Arrow를 직접 import해서 쓸 일은 많지 않아서, 이름은 자주 보는데 정체는 흐릿한 경우가 많다. 이 글은 Arrow가 무엇을 정해 두었는지, 메모리에서 데이터가 어떻게 생겼는지, 그 덕분에 도구 사이에서 무엇이 빨라지는지를 pyarrow로 직접 확인하며 정리한다. [Parquet 글](/posts/parquet-compression-sorting)이 **디스크**에 열 지향으로 저장하는 이야기였다면, 이 글은 **메모리**에서 열 지향으로 다루는 이야기다.

실행 환경은 pyarrow 26.0.1, pandas 3.1.2, polars 2.2.0, DuckDB 2.0.1이고, 예제 데이터는 [pandas에서 polars로](/posts/polars-01-basics) 시리즈에서 쓴 nycflights13 항공편(33만 행)과 1천만 행짜리 합성 데이터다.

## 1. Arrow란

Apache Arrow는 **표 형태 데이터를 메모리에 어떻게 놓을지 정한 표준 명세**와, 그 명세를 여러 언어로 구현한 라이브러리 모음이다. 2016년 pandas를 만든 Wes McKinney와 여러 데이터 프로젝트 개발자들이 함께 시작했다.

![Arrow 이전에는 pandas, Spark, R, DuckDB가 서로 데이터를 넘길 때마다 각자의 형식으로 직렬화하고 다시 읽는 변환기가 쌍마다 필요했고, Arrow 이후에는 모두 같은 메모리 형식을 쓰므로 변환 없이 버퍼를 그대로 넘긴다](./figures/fig-arrow-interop.svg)

Arrow 이전에는 도구마다 메모리 표현이 달랐다. pandas는 NumPy 배열과 파이썬 객체, Spark는 JVM 객체, R은 R 벡터를 썼다. 그래서 Spark에서 pandas로 데이터를 넘기려면 한 행씩 꺼내 직렬화하고(pickle 등), 받는 쪽에서 다시 풀어 자기 형식으로 만들어야 했다. 도구가 $n$개면 변환기가 $n^2$개에 가깝게 필요하고, 변환 시간이 계산 시간보다 긴 경우도 흔했다.

Arrow는 "메모리에서 열 하나는 이렇게 생겼다"를 바이트 단위까지 정해 둔다. 모두가 같은 모양을 쓰면 넘길 때 변환할 것이 없다. 버퍼의 주소만 넘기면 받는 쪽이 그대로 읽는다. 이것을 **제로 카피(zero-copy)** 라고 한다.

| 구분 | Parquet | Arrow |
|---|---|---|
| 목적 | 디스크 저장 | 메모리에서 계산, 프로세스 사이 전달 |
| 압축 | 인코딩 + 블록 압축으로 최대한 작게 | 기본은 압축하지 않음. 바로 읽어 계산할 수 있게 |
| 읽을 때 | 압축 해제와 디코딩이 필요 | 그대로 쓰거나 메모리 맵 |
| 임의 접근 | 페이지 단위로 풀어야 함 | i번째 값을 바로 계산해 읽음 |

둘은 경쟁 관계가 아니다. 디스크에는 Parquet으로 두고, 읽어 들이면 Arrow가 되는 것이 보통의 흐름이다. pyarrow의 `pq.read_table`이 돌려주는 것도 Arrow Table이다.

## 2. 메모리 구조

### 2.1 배열 하나: 유효성 비트맵과 데이터 버퍼

Arrow의 기본 단위는 **배열(Array)** 이다. 한 가지 타입의 값을 이어 놓은 것으로, 몇 개의 **버퍼**(연속된 바이트 덩어리)로 이루어진다.

```python
import pyarrow as pa

a = pa.array([1, None, 3, 4], type=pa.int64())
print(a.type, len(a), a.null_count)
for buf in a.buffers():
    print(buf.size, buf.to_pybytes().hex(" ", 8) if buf else None)
```
```text
int64 4 1
1 0d
32 0100000000000000 0000000000000000 0300000000000000 0400000000000000
```

버퍼가 두 개 나온다. 첫째는 **유효성 비트맵(validity bitmap)** 이다. 값마다 1비트를 쓰고, 값이 있으면 1, null이면 0이다. 첫 바이트 `0d`는 이진수 `00001101`이고, 오른쪽(낮은 비트)부터 읽으면 1, 0, 1, 1이다. 두 번째 값이 null이라는 뜻이다. 둘째는 **데이터 버퍼**로, 8바이트 정수 4개가 32바이트에 이어져 있다. null 자리에도 8바이트가 자리를 차지한다(값은 의미 없음). 이렇게 해야 i번째 값의 위치가 항상 `8 × i`로 계산되어 바로 찾아갈 수 있다.

null이 하나도 없으면 비트맵을 아예 만들지 않는다.

```python
pa.array([1, 2, 3]).buffers()[0] is None
```
```text
True
```

NumPy와 비교하면 차이가 분명하다. NumPy 정수 배열에는 결측을 표시할 자리가 없어서, pandas는 오랫동안 null이 섞인 정수 열을 `float64`로 바꾸고 `NaN`을 넣었다. Arrow는 타입과 결측을 따로 들고 있으므로 정수는 정수로 남는다.

### 2.2 문자열: 오프셋 버퍼

길이가 제각각인 문자열은 버퍼가 하나 더 필요하다.

![문자열 배열 ["ab", null, "cde", ""]는 유효성 비트맵 1011, 오프셋 버퍼 0 2 2 5 5, 데이터 버퍼 abcde로 저장된다. i번째 문자열은 오프셋 i와 i+1 사이의 바이트다](./figures/fig-arrow-layout.svg)

```python
s = pa.array(["ab", None, "cde", ""], type=pa.string())
validity, offsets, data = s.buffers()
print(pa.Array.from_buffers(pa.int32(), 5, [None, offsets]))
print(data.to_pybytes())
```
```text
[
  0,
  2,
  2,
  5,
  5
]
b'abcde'
```

모든 문자열의 바이트를 **데이터 버퍼** 하나에 이어 붙이고, 각 문자열이 어디서 시작하는지를 **오프셋 버퍼**에 적는다. i번째 문자열은 `data[offsets[i]:offsets[i+1]]`이다. 오프셋이 값보다 하나 많은 5개인 이유다. null과 빈 문자열은 둘 다 길이 0이지만, 비트맵으로 구분된다.

파이썬 리스트에 문자열을 담으면 문자열마다 따로 떨어진 객체가 생기고 리스트는 그 주소만 들고 있다. Arrow는 모든 문자가 한 덩어리에 붙어 있어서 캐시에 잘 맞고, 통째로 다른 프로세스에 넘기기도 쉽다.

### 2.3 RecordBatch, Table, ChunkedArray

표는 배열을 열로 모은 것이다.

| 구조 | 뜻 |
|---|---|
| Schema | 열 이름과 타입 목록 |
| RecordBatch | 길이가 같은 배열 여러 개 + Schema. 전송과 스트리밍의 단위 |
| ChunkedArray | 같은 타입의 배열 여러 조각을 이어 하나의 열처럼 보이게 한 것 |
| Table | ChunkedArray 열 여러 개 + Schema. RecordBatch를 세로로 이어 붙인 것과 같다 |

```python
import pyarrow.parquet as pq

flights = pq.read_table("flights.parquet")
print(flights.num_rows, flights.num_columns)
print(flights.schema.field("carrier"), flights.schema.field("time_hour"))
col = flights.column("dep_delay")
print(type(col).__name__, col.num_chunks, col.null_count)
```
```text
336776 19
pyarrow.Field<carrier: large_string> pyarrow.Field<time_hour: timestamp[us, tz=UTC]>
ChunkedArray 4 8255
```

Parquet을 읽으면 Row Group마다 조각이 생기므로 열이 ChunkedArray가 된다. 조각을 하나로 합치려면 메모리를 새로 잡아 복사해야 하는데, Arrow는 합치지 않고 조각을 그대로 둔 채 하나의 열처럼 다룬다. 필요하면 `combine_chunks()`로 합친다.

```python
batches = flights.to_batches(max_chunksize=100_000)
print(len(batches), [b.num_rows for b in batches])
pa.Table.from_batches(batches).equals(flights)
```
```text
4 [99341, 93091, 93201, 51143]
True
```

### 2.4 왜 이렇게 생겼나

- **연속 메모리**: 한 열의 값이 빈틈없이 이어져 있어서 CPU 캐시에 잘 맞고, SIMD(명령 하나로 값 여러 개를 한꺼번에 처리하는 CPU 기능)를 쓰기 좋다. 버퍼는 64바이트 경계에 맞춰 할당하는 것을 권장한다.
- **O(1) 임의 접근**: 고정 길이 타입은 `너비 × i`, 문자열은 오프셋 두 개로 i번째 값을 바로 찾는다.
- **불변(immutable)**: 한번 만든 배열은 고치지 않는다. 그래서 여러 스레드나 프로세스가 같은 버퍼를 잠금 없이 함께 읽을 수 있다. 값을 바꾸는 연산은 새 배열을 만든다.
- **자르기가 공짜**: `slice`는 버퍼를 복사하지 않고 시작 위치(offset)와 길이만 바꾼 새 배열을 만든다.

```python
big = pa.array(range(10_000_000))
part = big.slice(5_000_000, 3)
print(part, part.offset)
part.buffers()[1].address == big.buffers()[1].address
```
```text
[
  5000000,
  5000001,
  5000002
] 5000000
True
```

## 3. 데이터 타입

| 분류 | Arrow 타입 | 메모 |
|---|---|---|
| 정수·실수 | `int8`~`int64`, `uint8`~`uint64`, `float32`, `float64` | null이 있어도 타입이 그대로다 |
| 논리 | `bool_` | 값 하나에 1비트(비트맵) |
| 문자열 | `string`, `large_string`, `string_view` | 오프셋이 각각 32비트, 64비트. `string_view`는 짧은 문자열을 바로 담는 새 형식 |
| 날짜·시간 | `date32`, `timestamp(unit, tz)`, `duration` | 단위(s, ms, us, ns)와 시간대를 타입에 담는다 |
| 고정 소수 | `decimal128(p, s)` | 정밀도와 소수 자리를 지정 |
| 범주 | `dictionary(index, value)` | 사전 + 번호 배열. pandas `category`, R `factor`에 해당 |
| 중첩 | `list_`, `struct`, `map_` | JSON 같은 중첩 데이터를 열 지향으로 담는다 |

`large_string`은 데이터 버퍼가 2GB를 넘을 수 있게 오프셋을 64비트로 늘린 것이다. 위의 항공편 파일은 polars가 써서 문자열이 `large_string`으로 되어 있다. polars는 내부에서 `string_view` 계열 형식을 쓰고, 내보낼 때 `large_string`으로 바꾼다.

사전 타입은 Parquet의 사전 인코딩과 같은 생각을 메모리에서 하는 것이다.

```python
carrier = flights.column("carrier").combine_chunks()
dict_carrier = carrier.dictionary_encode()
print(dict_carrier.type)
print(dict_carrier.dictionary[:5])
print(f"{carrier.nbytes:,} → {dict_carrier.nbytes:,} 바이트")
```
```text
dictionary<values=large_string, indices=int32, ordered=0>
[
  "UA",
  "AA",
  "B6",
  "DL",
  "EV"
]
3,367,760 → 1,347,264 바이트
```

항공사 코드 16개를 사전에 한 번씩만 두고, 33만 행은 4바이트 번호로 들고 있다.

## 4. 제로 카피로 도구 넘나들기

### 4.1 NumPy

null이 없는 숫자 배열은 NumPy 배열로 복사 없이 볼 수 있다. 데이터 버퍼가 NumPy 배열의 메모리 구조와 똑같기 때문이다.

```python
import numpy as np

x = pa.array(np.arange(5, dtype="float64"))
view = x.to_numpy(zero_copy_only=True)
print(view, view.flags.writeable)
```
```text
[0. 1. 2. 3. 4.] False
```

Arrow 배열은 불변이므로 NumPy 쪽에서도 읽기 전용으로 나온다. null이 있으면 NumPy에는 결측을 담을 곳이 없어서 제로 카피가 불가능하다.

```python
pa.array([1.0, None]).to_numpy(zero_copy_only=True)
```
```text
ArrowInvalid: Needed to copy 1 chunks with 1 nulls, but zero_copy_only was True
```

`zero_copy_only=False`로 하면 복사하면서 null을 `NaN`으로 채운다. 문자열도 NumPy에는 같은 구조가 없으므로 언제나 복사가 일어난다.

### 4.2 polars

polars는 내부 메모리가 Arrow 형식이다. Arrow Table을 polars DataFrame으로 바꾸거나 되돌리는 일은 대부분 버퍼를 공유하는 것으로 끝난다.

```python
import polars as pl
import time

t0 = time.perf_counter()
df = pl.from_arrow(flights, rechunk=False)
back = df.to_arrow()
print(f"{(time.perf_counter() - t0) * 1000:.1f} ms")
addr = lambda t: [c.buffers()[1].address for c in t.column("dep_delay").chunks]
addr(flights) == addr(back)
```
```text
5.8 ms
True
```

33만 행 19열을 오가는 데 몇 밀리초면 충분하고, 갔다 돌아온 숫자 열의 조각별 데이터 버퍼 주소가 원래와 같다. 같은 메모리를 polars가 그대로 쓰고 있다는 뜻이다. `rechunk=False`를 준 이유는 기본값(`rechunk=True`)이 4개 조각을 하나로 합치기 때문이다. 합치려면 새 버퍼에 복사해야 하므로 그때는 제로 카피가 아니다. 문자열 열도 polars 내부 형식(`string_view` 계열)으로 바꾸는 과정에서 복사가 일어날 수 있다.

### 4.3 pandas

pandas 3.0부터 기본 문자열 타입(`str`)이 pyarrow가 있으면 Arrow 배열로 저장된다.

```python
import pandas as pd

s = pd.Series(["JFK", "LGA", None])
print(s.dtype, type(s.array).__name__)
```
```text
str ArrowStringArray
```

숫자는 여전히 NumPy가 기본이다. 그래서 Arrow Table을 그냥 `to_pandas()`하면 null이 섞인 정수 열이 `float64`가 되는 옛 규칙이 그대로 적용된다. 모든 열을 Arrow로 유지하려면 `types_mapper=pd.ArrowDtype`을 주거나, 읽을 때 `dtype_backend="pyarrow"`를 쓴다.

```python
t = pa.table({"n": pa.array([1, None, 3]), "s": ["a", "b", None]})
print(t.to_pandas().dtypes.to_dict())
print(t.to_pandas(types_mapper=pd.ArrowDtype).dtypes.to_dict())
```
```text
{'n': dtype('float64'), 's': <StringDtype(na_value=nan)>}
{'n': int64[pyarrow], 's': string[pyarrow]}
```

`int64[pyarrow]`는 Arrow 배열을 그대로 감싼 열이라 변환 비용이 거의 없고 결측도 정수 그대로 담는다. 다만 NumPy를 전제로 짠 연산 일부는 내부에서 다시 NumPy로 바꾸므로, 어느 쪽이 빠른지는 작업마다 다르다.

### 4.4 DuckDB

DuckDB는 파이썬 변수에 담긴 Arrow Table을 테이블 이름처럼 SQL에서 바로 읽는다. 데이터를 DuckDB로 옮기지 않고 Arrow 버퍼를 직접 훑는다.

```python
import duckdb

res = duckdb.sql("""
    SELECT carrier, count(*) AS n, round(avg(dep_delay), 1) AS avg_delay
    FROM flights
    GROUP BY carrier ORDER BY n DESC LIMIT 4
""").to_arrow_table()
print(res)
```
```text
pyarrow.Table
carrier: string
n: int64
avg_delay: double
----
carrier: [["UA","B6","EV","DL"]]
n: [[58665,54635,54173,48110]]
avg_delay: [[12.1,13,20,9.3]]
```

결과도 `to_arrow_table()`로 Arrow Table을 받는다. 이 Table을 그대로 `pl.from_arrow`에 넘기면 DuckDB → polars가 변환 없이 이어진다. 참고로 DuckDB 1.4부터 `.arrow()`는 Table이 아니라 조각씩 꺼내는 `RecordBatchReader`를 돌려준다.

### 4.5 원리: C 데이터 인터페이스

pyarrow를 거치지 않고도 polars, DuckDB, pandas가 서로 Arrow를 주고받을 수 있는 것은 **Arrow C 데이터 인터페이스** 덕분이다. 배열을 C 구조체 두 개(`ArrowSchema`, `ArrowArray`)로 표현하는 규약으로, 구조체에는 타입 정보와 버퍼 주소, 그리고 다 쓴 뒤 메모리를 돌려줄 함수가 들어 있다. 파이썬에서는 이 구조체를 PyCapsule로 감싸 `__arrow_c_stream__` 같은 메서드로 꺼낸다.

```python
print(hasattr(df, "__arrow_c_stream__"), hasattr(res, "__arrow_c_stream__"))
pa.table(df).num_rows
```
```text
True True
336776
```

`pa.table(df)`는 polars DataFrame이 무엇인지 몰라도, `__arrow_c_stream__`가 있으니 그 구조체를 받아 버퍼를 그대로 쓴다. 라이브러리끼리 서로를 import하지 않아도 되는 것이 핵심이다.

## 5. Arrow IPC 파일 (Feather)

Arrow 메모리를 바이트 그대로 파일이나 네트워크로 내보내는 형식이 **Arrow IPC**다. 파일 형식은 **Feather**(버전 2)라고도 부르고 확장자는 `.arrow`나 `.feather`를 쓴다. 스트림 형식은 RecordBatch를 차례로 보내는 형태로, 프로세스 사이 전송에 쓴다.

1천만 행 합성 데이터를 Parquet(ZSTD), Arrow IPC(압축 없음), Arrow IPC(ZSTD)로 써서 크기와 읽기 시간을 비교해 보자.

```python
import os
import pyarrow.feather as feather

big = pq.read_table("big.parquet")
print(big.schema)
pq.write_table(big, "arrow_demo.parquet", compression="zstd")
feather.write_feather(big, "arrow_demo.arrow", compression="uncompressed")
feather.write_feather(big, "arrow_demo_zstd.arrow", compression="zstd")
for f in ["arrow_demo.parquet", "arrow_demo.arrow", "arrow_demo_zstd.arrow"]:
    print(f"{f:<24}{os.path.getsize(f) / 2**20:8.1f} MB")
```
```text
id: int64
store: int64
cat: large_string
qty: int64
price: double
date: date32[day]
arrow_demo.parquet          65.0 MB
arrow_demo.arrow           429.2 MB
arrow_demo_zstd.arrow       90.5 MB
```

```python
def timed(fn, n=5):
    best = float("inf")
    for _ in range(n):
        t0 = time.perf_counter(); fn(); best = min(best, time.perf_counter() - t0)
    return best

print(f"Parquet       {timed(lambda: pq.read_table('arrow_demo.parquet')):.3f}초")
print(f"IPC 압축 없음 {timed(lambda: feather.read_table('arrow_demo.arrow')):.3f}초")
print(f"IPC ZSTD      {timed(lambda: feather.read_table('arrow_demo_zstd.arrow')):.3f}초")
one = lambda f: lambda: f(use_threads=False)
print(f"Parquet 1스레드 {timed(one(lambda **k: pq.read_table('arrow_demo.parquet', **k))):.3f}초")
print(f"IPC 1스레드     {timed(one(lambda **k: feather.read_table('arrow_demo.arrow', **k))):.3f}초")
```
```text
Parquet       0.058초
IPC 압축 없음 0.068초
IPC ZSTD      0.105초
Parquet 1스레드 0.117초
IPC 1스레드     0.064초
```

파일 크기는 Parquet이 가장 작고, 압축하지 않은 IPC는 6배 넘게 크다. 읽기 시간은 Parquet과 압축 없는 IPC가 비슷하게 나왔다. pyarrow가 Parquet을 여러 스레드로 나눠 풀기 때문이다. 스레드를 하나로 묶으면 차이가 드러난다. Parquet은 디코딩과 압축 해제에 CPU를 쓰고, 압축 없는 IPC는 바이트를 거의 그대로 옮기기만 한다. 즉 IPC의 이점은 "빨리 읽는다"보다 **읽는 데 CPU를 거의 쓰지 않는다**는 데 있고, 이것이 다음의 메모리 맵으로 이어진다. 시간은 M 시리즈 맥북에서 파일이 디스크 캐시에 올라간 상태로 잰 값이다. 디스크에서 처음 읽는다면 파일이 작은 Parquet이 유리해진다.

### 5.1 메모리 맵

압축하지 않은 IPC 파일은 디스크의 바이트 배치가 메모리의 Arrow 배치와 같다. 그래서 파일을 **메모리 맵**하면 읽지 않고도 바로 Table로 쓸 수 있다. 운영체제가 실제로 접근하는 페이지만 그때그때 디스크에서 올린다.

```python
before = pa.total_allocated_bytes()
t0 = time.perf_counter()
source = pa.memory_map("arrow_demo.arrow")
mapped = pa.ipc.open_file(source).read_all()
print(f"{(time.perf_counter() - t0) * 1000:.2f} ms, 행 {mapped.num_rows:,}")
print(f"새로 할당한 메모리: {pa.total_allocated_bytes() - before:,} 바이트")
```
```text
17.00 ms, 행 10,000,000
새로 할당한 메모리: 0 바이트
```

1천만 행 Table이 준비됐는데 Arrow가 새로 잡은 메모리는 0바이트다. 걸린 시간은 데이터를 읽은 시간이 아니라 파일 끝의 메타데이터를 읽고 버퍼 위치를 계산한 시간이다. 각 열의 버퍼는 파일의 해당 위치를 그대로 가리키고, 실제 바이트는 계산하면서 접근할 때 운영체제가 올린다. 그래서 파일이 RAM보다 커도 열 수 있고, 여러 프로세스가 같은 파일을 맵하면 메모리의 같은 페이지를 함께 쓴다. 압축한 파일이나 Parquet은 풀어서 새 버퍼를 만들어야 하므로 이렇게 할 수 없다.

### 5.2 언제 무엇을 쓰나

| 상황 | 형식 |
|---|---|
| 오래 보관, 공유, 저장 비용이 중요 | Parquet |
| 여러 엔진(Spark, DuckDB, BigQuery 등)에서 읽어야 함 | Parquet |
| 한 작업 안에서 잠깐 쓰고 다시 읽는 중간 결과 | Arrow IPC |
| 같은 파일을 여러 프로세스가 반복해서 읽음 | Arrow IPC(압축 없음) + 메모리 맵 |
| 프로세스·서버 사이 전송 | Arrow IPC 스트림, Arrow Flight |

Arrow IPC 형식은 1.0(2020년) 이후 하위 호환을 약속하지만, 장기 보관용 표준으로 자리잡은 쪽은 Parquet이다. 보관은 Parquet, 계산과 전달은 Arrow라고 기억하면 된다.

## 6. compute와 Dataset

### 6.1 compute

pyarrow에는 Arrow 배열에 바로 거는 연산 함수 모음(`pyarrow.compute`)이 있다. C++로 구현되어 있고 null 처리가 일관된다.

```python
import pyarrow.compute as pc

delay = flights.column("dep_delay")
print(round(pc.mean(delay).as_py(), 2), pc.max(delay), pc.count(delay, mode="only_null"))
late = flights.filter(pc.greater(delay, 60))
print(late.num_rows)
(flights.group_by("origin")
    .aggregate([("dep_delay", "mean"), ("dep_delay", "count")])
    .sort_by("origin"))
```
```text
12.64 1301.0 8255
26581
pyarrow.Table
origin: large_string
dep_delay_mean: double
dep_delay_count: int64
----
origin: [["EWR","JFK","LGA"]]
dep_delay_mean: [[15.10795435218885,12.112159099217665,10.3468756464944]]
dep_delay_count: [[117596,109416,101509]]
```

`pc.mean`은 null을 건너뛰고 계산한다. `group_by`, `join`, `sort_by` 같은 기본 연산도 있지만, 표 다루기는 polars나 DuckDB가 훨씬 편하다. compute는 그 엔진들이 없을 때나 Arrow 배열에 간단한 계산을 바로 걸 때 쓴다.

### 6.2 Dataset

`pyarrow.dataset`은 여러 파일로 나뉜 데이터를 하나의 표처럼 다룬다. `write_dataset`으로 열 값마다 폴더를 나눠 쓸 수 있고, 읽을 때는 Hive 방식 폴더 이름(`origin=JFK/`)에서 열을 읽어 내며, 조건에 맞지 않는 폴더와 Row Group은 아예 읽지 않는다.

```python
import pyarrow.dataset as ds

ds.write_dataset(flights, "flights_by_origin", format="parquet",
                 partitioning=["origin"], partitioning_flavor="hive",
                 existing_data_behavior="overwrite_or_ignore")
dset = ds.dataset("flights_by_origin", format="parquet", partitioning="hive")
print(sorted(os.path.relpath(f, "flights_by_origin") for f in dset.files))
jfk = dset.to_table(columns=["carrier", "dep_delay"], filter=ds.field("origin") == "JFK")
print(jfk.num_rows)
```
```text
['origin=EWR/part-0.parquet', 'origin=JFK/part-0.parquet', 'origin=LGA/part-0.parquet']
111279
```

`filter`의 `origin == "JFK"`는 폴더 이름만 보고 `origin=JFK` 폴더의 파일만 읽게 만든다. polars의 `scan_parquet`, DuckDB의 `read_parquet`도 같은 일을 하고, 실제로 DuckDB는 Arrow Dataset 객체도 직접 질의할 수 있다.

## 7. 생태계

Arrow 프로젝트는 메모리 형식 말고도 그 위에 여러 구성 요소를 두고 있다.

| 구성 요소 | 하는 일 |
|---|---|
| 언어별 구현 | C++(pyarrow, R arrow의 바탕), Rust(arrow-rs), Java, Go, JavaScript 등 |
| Arrow Flight | gRPC 위에서 RecordBatch를 주고받는 RPC 프레임워크. 대용량 전송에 쓴다 |
| Flight SQL | Flight 위에서 SQL을 실행하고 결과를 Arrow로 받는 규약 |
| ADBC | 데이터베이스 연결 API. ODBC/JDBC처럼 쓰되 결과를 행이 아니라 Arrow로 받는다 |
| DataFusion | Rust로 만든 Arrow 기반 쿼리 엔진 |
| nanoarrow | C 데이터 인터페이스만 담은 작은 C 라이브러리. 다른 라이브러리가 Arrow를 주고받는 데 쓴다 |

데이터 분석가 입장에서 체감하는 곳은 이렇다.

- **Spark**: `spark.sql.execution.arrow.pyspark.enabled`를 켜면 `toPandas()`와 pandas UDF가 Arrow로 데이터를 넘겨 몇 배에서 수십 배 빨라진다.
- **R**: `arrow` 패키지로 Parquet·Feather를 읽고 dplyr 문법으로 질의한다. R과 파이썬이 Feather 파일 하나로 데이터를 주고받을 수 있다.
- **DB 드라이버**: Snowflake, BigQuery, PostgreSQL(ADBC) 드라이버가 결과를 Arrow로 내려주면 `fetch_arrow_table()` 한 번으로 받아 polars나 pandas로 넘길 수 있다. 행 단위로 파이썬 객체를 만드는 과정이 사라진다.

```python
# Snowflake 커넥터 예시: 결과를 Arrow로 받아 바로 polars로
cur.execute("SELECT * FROM sales WHERE dt >= '2026-01-01'")
df = pl.from_arrow(cur.fetch_arrow_all())
```

## 정리

- Apache Arrow는 열 지향 표 데이터의 **메모리 배치 표준**이다. 모두가 같은 배치를 쓰니 도구 사이에서 변환 없이 버퍼를 넘길 수 있다(제로 카피).
- 배열은 유효성 비트맵 + 데이터 버퍼로, 문자열은 여기에 오프셋 버퍼가 더해진다. null이 있어도 정수는 정수로 남는다.
- RecordBatch는 같은 길이의 열 묶음, Table은 열마다 조각(ChunkedArray)을 둔 RecordBatch의 모음이다. 배열은 불변이고 `slice`는 복사하지 않는다.
- polars는 내부가 Arrow, pandas 3.0은 문자열 기본값이 Arrow, DuckDB는 Arrow Table을 바로 질의한다. 이 연결은 C 데이터 인터페이스(`__arrow_c_stream__`)로 이루어진다.
- Arrow IPC(Feather)는 메모리 배치를 그대로 쓴 파일이다. 압축하지 않으면 메모리 맵으로 즉시 열 수 있다. 보관은 Parquet, 계산과 전달은 Arrow.

## 참고자료

- [Apache Arrow Documentation](https://arrow.apache.org/docs/)
- [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html)
- [The Arrow C Data Interface](https://arrow.apache.org/docs/format/CDataInterface.html)
- [The Arrow PyCapsule Interface](https://arrow.apache.org/docs/format/CDataInterface/PyCapsuleInterface.html)
- [pandas - PyArrow Functionality](https://pandas.pydata.org/docs/user_guide/pyarrow.html)
- [DuckDB - Integration with Apache Arrow](https://duckdb.org/docs/guides/python/sql_on_arrow)
