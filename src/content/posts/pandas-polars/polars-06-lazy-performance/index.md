---
title: 'polars 지연 실행과 성능: LazyFrame, 질의 최적화, 스트리밍, 벤치마크'
published: 2026-12-08
draft: false
description: 'polars의 지연 실행(LazyFrame)이 어떻게 질의를 최적화하는지 explain으로 확인하고, 메모리보다 큰 데이터를 처리하는 스트리밍 엔진과 sink, 파티션 Parquet을 정리했다. 1천만 행 데이터로 pandas와 polars의 읽기, 필터, 집계, 조인, 정렬 속도와 메모리를 직접 재고 느려지는 패턴을 짚었다.'
series: 'pandas에서 polars로'
seriesOrder: 6
tags: ['데이터 전처리', 'Python']
---

지금까지는 `pl.read_csv`로 읽은 DataFrame에 바로 연산을 거는 **즉시 실행(eager)** 방식만 썼다. pandas와 같은 방식이다. polars의 진짜 장점은 **지연 실행(lazy)에** 있다. 계산을 곧바로 하지 않고 계획만 쌓아 두었다가, 끝에서 계획 전체를 최적화한 뒤 한 번에 실행한다. pandas에는 없는 기능이라 이 글은 polars 위주로 진행하고, 마지막에 1천만 행 데이터로 둘의 속도를 잰다. 시간은 Apple M1 Pro(8코어, 16GB)에서 잰 값이라 PC마다 다르다.

```python
import pandas as pd
import polars as pl

df = pl.read_csv("flights.csv", try_parse_dates=True)
df.write_parquet("flights.parquet")
```

## 1. LazyFrame

지연 실행을 시작하는 방법은 두 가지다.

| 시작 | 쓰는 때 |
|---|---|
| `pl.scan_csv(...)`, `pl.scan_parquet(...)`, `pl.scan_ndjson(...)` | 파일에서 시작. 가장 효과가 크다 |
| `df.lazy()` | 이미 메모리에 있는 DataFrame에서 시작 |

LazyFrame에 거는 메서드(`filter`, `with_columns`, `group_by`, `join`...)는 DataFrame과 똑같다. 다른 점은 결과가 계산되지 않고 **계획**만 돌아온다는 것이다. 끝에 `collect()`를 불러야 실행된다.

```python
q = (
    pl.scan_parquet("flights.parquet")
    .filter(pl.col("origin") == "JFK")
    .group_by("carrier")
    .agg(pl.col("dep_delay").mean())
    .sort("dep_delay")
)
type(q).__name__
```
```text
'LazyFrame'
```

```python
q.collect().head(3)
```
```text
shape: (3, 2)
┌─────────┬───────────┐
│ carrier ┆ dep_delay │
│ ---     ┆ ---       │
│ str     ┆ f64       │
╞═════════╪═══════════╡
│ HA      ┆ 4.900585  │
│ US      ┆ 5.866959  │
│ UA      ┆ 7.9       │
└─────────┴───────────┘
```

pandas로 같은 일을 하면 파일 전체(19개 열, 33만 행)를 먼저 읽고 나서 거른다. polars의 지연 실행은 아래에서 보듯 필요한 열 3개만, 그것도 조건을 걸면서 읽는다.

## 2. 최적화 확인: explain

`explain()`은 실행 계획을 문자열로 보여 준다. 아래에서 위로 읽는다. `optimized=False`를 주면 최적화 전 계획을 본다.

```python
print(q.explain(optimized=False))
```
```text
SORT BY [col("dep_delay")]
  AGGREGATE[maintain_order: false]
    [col("dep_delay").mean()] BY [col("carrier")]
    FROM
    FILTER col("origin") == "JFK"
    FROM
      Parquet SCAN [flights.parquet]
      PROJECT */19 COLUMNS
      ESTIMATED ROWS: 336776
```

```python
print(q.explain())
```
```text
SORT BY [col("dep_delay")]
  AGGREGATE[maintain_order: false]
    [col("dep_delay").mean()] BY [col("carrier")]
    FROM
    simple π 2/2 ["carrier", "dep_delay"]
      Parquet SCAN [flights.parquet]
      PROJECT 3/19 COLUMNS
      SELECTION: col("origin") == "JFK"
      ESTIMATED ROWS: 336776
```

두 계획을 비교하면 최적화가 무엇을 했는지 보인다.

- **프로젝션 푸시다운**: `PROJECT */19 COLUMNS`가 `PROJECT 3/19 COLUMNS`로 바뀌었다. 질의에 필요한 `origin`, `carrier`, `dep_delay`만 읽는다.
- **프레디킷 푸시다운**: 따로 있던 `FILTER`가 사라지고 `SELECTION`으로 스캔 안에 들어갔다. 파일을 읽는 단계에서 거른다. Parquet은 행 그룹마다 최솟값·최댓값 통계를 갖고 있어서 조건에 안 맞는 행 그룹은 아예 건너뛴다.

![최적화 전에는 19개 열을 모두 스캔한 뒤 거르고, 최적화 후에는 3개 열과 JFK 행만 스캔하는 실행 계획 비교](./figures/fig-pl-pushdown.svg)

그 밖에도 앞 n행만 필요하면 그만큼만 읽는 **슬라이스 푸시다운**, 같은 하위 표현식을 한 번만 계산하는 **공통 부분식 제거**, 조인 순서 조정 등이 자동으로 적용된다. CSV에 `head`를 건 계획을 보자.

```python
print(
    pl.scan_csv("flights.csv")
    .filter(pl.col("dep_delay") > 100)
    .select("carrier", "dep_delay")
    .head(5)
    .explain()
)
```
```text
simple π 2/2 ["carrier", "dep_delay"]
  SLICE[offset: 0, len: 5]
    Csv SCAN [flights.csv]
    PROJECT 2/19 COLUMNS
    SELECTION: col("dep_delay") > 100.0
    ESTIMATED ROWS: 349390
```

## 3. 실행 전에 스키마 확인

지연 실행의 또 다른 이점은 **실행 전에 오류를 잡는 것**이다. 계획을 만들 때 열 이름과 자료형을 따라가므로, 긴 계산을 돌린 뒤에야 오타를 발견하는 일이 없다. `collect_schema()`는 데이터를 읽지 않고 결과 스키마만 계산한다.

```python
q.collect_schema()
```
```text
Schema({'carrier': String, 'dep_delay': Float64})
```

```python
pl.scan_parquet("flights.parquet").select(pl.col("dep_dealy")).collect_schema()
```
```text
ColumnNotFoundError: unable to find column "dep_dealy"
```

## 4. 즉시 실행과 지연 실행 섞기

실무에서는 둘을 오간다. 대괄호 접근, `pivot`(열 목록을 미리 모를 때), 결과 출력처럼 데이터를 봐야 하는 일은 즉시 실행으로, 나머지는 지연 실행으로 하면 된다.

| 하는 일 | 방법 |
|---|---|
| DataFrame → LazyFrame | `df.lazy()` |
| LazyFrame → DataFrame | `lf.collect()` |
| 앞부분만 빨리 보기 | `lf.head(5).collect()` |
| 여러 질의를 한 번에 | `pl.collect_all([lf1, lf2])` (공통 부분을 한 번만 계산) |
| 중간 결과 재사용 | `lf.cache()` |
| 컨텍스트 안에서 즉시 실행처럼 | `df.lazy().(...).collect()` 를 함수로 감싸 `pipe` |

`collect_all`은 같은 파일을 읽는 질의 여러 개를 함께 최적화한다.

```python
base = pl.scan_parquet("flights.parquet").filter(pl.col("dep_delay") > 0)
by_origin = base.group_by("origin").len().sort("origin")
by_month = base.group_by("month").agg(pl.col("dep_delay").mean()).sort("month")
a, b = pl.collect_all([by_origin, by_month])
a
```
```text
shape: (3, 2)
┌────────┬───────┐
│ origin ┆ len   │
│ ---    ┆ ---   │
│ str    ┆ u32   │
╞════════╪═══════╡
│ EWR    ┆ 52711 │
│ JFK    ┆ 42031 │
│ LGA    ┆ 33690 │
└────────┴───────┘
```

## 5. 메모리보다 큰 데이터: 스트리밍과 sink

기본 엔진은 데이터를 메모리에 모두 올려 처리한다. `collect(engine="streaming")`을 주면 **스트리밍 엔진**이 데이터를 조각(morsel)으로 나눠 흘려보내며 처리하므로, 메모리보다 큰 파일도 집계할 수 있다. 전역 기본값은 `pl.Config.set_engine_affinity("streaming")`으로 바꾼다.

```python
q.collect(engine="streaming").head(3)
```
```text
shape: (3, 2)
┌─────────┬───────────┐
│ carrier ┆ dep_delay │
│ ---     ┆ ---       │
│ str     ┆ f64       │
╞═════════╪═══════════╡
│ HA      ┆ 4.900585  │
│ US      ┆ 5.866959  │
│ UA      ┆ 7.9       │
└─────────┴───────────┘
```

결과마저 커서 메모리에 담을 수 없으면 `collect` 대신 `sink_*`로 파일에 바로 쓴다. 읽기, 변환, 쓰기가 모두 스트리밍으로 돈다.

```python
(
    pl.scan_csv("flights.csv", try_parse_dates=True)
    .filter(pl.col("dep_delay").is_not_null())
    .with_columns(gain=pl.col("dep_delay") - pl.col("arr_delay"))
    .sink_parquet("flights_clean.parquet")
)
pl.scan_parquet("flights_clean.parquet").select(pl.len()).collect().item()
```
```text
328521
```

`sink_csv`, `sink_ndjson`, `sink_ipc`도 있다.

### 5.1 파티션으로 나눠 저장하기

큰 데이터는 자주 거르는 열(날짜, 지역) 기준으로 폴더를 나눠 저장한다. `origin=JFK/` 같은 폴더 이름을 **하이브(Hive) 파티션**이라고 한다. 이렇게 저장해 두면 `scan_parquet`이 폴더 이름을 열로 읽고, 조건에 맞지 않는 폴더는 열지도 않는다.

:::compare
```python title="pandas"
pdf = pd.read_parquet("flights.parquet")
pdf.to_parquet("by_origin_pd", partition_cols=["origin"])
sorted(__import__("os").listdir("by_origin_pd"))
```
```text
['origin=EWR', 'origin=JFK', 'origin=LGA']
```
```python title="polars"
df.write_parquet("by_origin", partition_by="origin")
sorted(__import__("os").listdir("by_origin"))
```
```text
['origin=EWR', 'origin=JFK', 'origin=LGA']
```
:::

```python
(pl.scan_parquet("by_origin/**/*.parquet", hive_partitioning=True)
   .filter(pl.col("origin") == "LGA")
   .select(pl.len())
   .collect()
   .item())
```
```text
104662
```

## 6. 얼마나 빠른가

### 6.1 실험 데이터

1천만 행짜리 가상 판매 데이터를 만든다. 매장(1만 개), 범주(5개), 수량, 가격, 날짜가 있다. 매장 정보 표(1만 행)도 만들어 조인에 쓴다.

```python
import numpy as np

rng = np.random.default_rng(0)
n = 10_000_000
big = pl.DataFrame({
    "id": np.arange(n),
    "store": rng.integers(0, 10_000, n),
    "cat": rng.choice(["A", "B", "C", "D", "E"], n),
    "qty": rng.integers(1, 10, n),
    "price": rng.gamma(2.0, 20.0, n).round(2),
    "date": np.datetime64("2024-01-01")
            + rng.integers(0, 365, n).astype("timedelta64[D]"),
})
stores = pl.DataFrame({"store": np.arange(10_000),
                       "region": rng.choice(["N", "S", "E", "W"], 10_000)})
big.write_parquet("big.parquet")
big.write_csv("big.csv")
stores.write_parquet("stores.parquet")
big.head(3)
```
```text
shape: (3, 6)
┌─────┬───────┬─────┬─────┬───────┬────────────┐
│ id  ┆ store ┆ cat ┆ qty ┆ price ┆ date       │
│ --- ┆ ---   ┆ --- ┆ --- ┆ ---   ┆ ---        │
│ i64 ┆ i64   ┆ str ┆ i64 ┆ f64   ┆ date       │
╞═════╪═══════╪═════╪═════╪═══════╪════════════╡
│ 0   ┆ 8506  ┆ A   ┆ 5   ┆ 59.03 ┆ 2024-10-23 │
│ 1   ┆ 6369  ┆ A   ┆ 2   ┆ 23.41 ┆ 2024-05-14 │
│ 2   ┆ 5111  ┆ C   ┆ 8   ┆ 8.44  ┆ 2024-02-19 │
└─────┴───────┴─────┴─────┴───────┴────────────┘
```

### 6.2 재는 방법

각 작업을 5번 돌려 가장 빠른 시간을 쓴다. pandas는 기본 설정(문자열은 pandas 3.0 기본인 Arrow 기반 `str`)이다.

```python
import time

def best(f, repeat=5):
    times = []
    for _ in range(repeat):
        t = time.perf_counter()
        f()
        times.append(time.perf_counter() - t)
    return min(times)

P = pd.read_parquet("big.parquet")
PS = pd.read_parquet("stores.parquet")
D = pl.read_parquet("big.parquet")
DS = stores

def pandas_pipeline():
    p = pd.read_parquet("big.parquet")
    return p[p["cat"] == "A"].groupby("store")["price"].sum()

def polars_eager_pipeline():
    d = pl.read_parquet("big.parquet")
    return d.filter(pl.col("cat") == "A").group_by("store").agg(pl.col("price").sum())

def polars_lazy_pipeline():
    return (pl.scan_parquet("big.parquet")
            .filter(pl.col("cat") == "A")
            .group_by("store").agg(pl.col("price").sum())
            .collect())

tasks = {
    "CSV 읽기": (lambda: pd.read_csv("big.csv"),
                 lambda: pl.read_csv("big.csv")),
    "Parquet 읽기": (lambda: pd.read_parquet("big.parquet"),
                     lambda: pl.read_parquet("big.parquet")),
    "필터(두 조건)": (lambda: P[(P["cat"] == "A") & (P["price"] > 50)],
                      lambda: D.filter(pl.col("cat") == "A", pl.col("price") > 50)),
    "집계(키 1개)": (lambda: P.groupby("store")["price"].mean(),
                     lambda: D.group_by("store").agg(pl.col("price").mean())),
    "집계(키 2개, 함수 2개)": (
        lambda: P.groupby(["cat", "store"]).agg(s=("price", "sum"), m=("qty", "mean")),
        lambda: D.group_by("cat", "store").agg(s=pl.col("price").sum(), m=pl.col("qty").mean())),
    "그룹 평균과의 차이": (
        lambda: P["price"] - P.groupby("store")["price"].transform("mean"),
        lambda: D.select(pl.col("price") - pl.col("price").mean().over("store"))),
    "조인(1만 행 표)": (lambda: P.merge(PS, on="store"),
                        lambda: D.join(DS, on="store")),
    "정렬(열 2개)": (lambda: P.sort_values(["store", "price"]),
                     lambda: D.sort("store", "price")),
    "문자열 소문자": (lambda: P["cat"].str.lower(),
                      lambda: D.select(pl.col("cat").str.to_lowercase())),
    "읽기+필터+집계": (pandas_pipeline, polars_eager_pipeline),
}
```

```python
rows = []
for name, (f_pd, f_pl) in tasks.items():
    t_pd, t_pl = best(f_pd), best(f_pl)
    rows.append((name, t_pd, t_pl))
rows.append(("읽기+필터+집계 (lazy)", best(pandas_pipeline), best(polars_lazy_pipeline)))

result = pl.DataFrame(rows, schema=["작업", "pandas(초)", "polars(초)"], orient="row")
result = result.with_columns(
    pl.col("pandas(초)", "polars(초)").round(3),
    배수=(pl.col("pandas(초)") / pl.col("polars(초)")).round(1),
)
with pl.Config(tbl_rows=20, tbl_hide_dataframe_shape=True, fmt_str_lengths=30,
               tbl_width_chars=80):
    print(result)
```
```text
┌────────────────────────┬────────────┬────────────┬──────┐
│ 작업                   ┆ pandas(초) ┆ polars(초) ┆ 배수 │
│ ---                    ┆ ---        ┆ ---        ┆ ---  │
│ str                    ┆ f64        ┆ f64        ┆ f64  │
╞════════════════════════╪════════════╪════════════╪══════╡
│ CSV 읽기               ┆ 0.153      ┆ 0.179      ┆ 0.9  │
│ Parquet 읽기           ┆ 0.089      ┆ 0.045      ┆ 1.9  │
│ 필터(두 조건)          ┆ 0.081      ┆ 0.008      ┆ 10.3 │
│ 집계(키 1개)           ┆ 0.073      ┆ 0.081      ┆ 0.9  │
│ 집계(키 2개, 함수 2개) ┆ 0.289      ┆ 0.17       ┆ 1.7  │
│ 그룹 평균과의 차이     ┆ 0.079      ┆ 0.089      ┆ 0.9  │
│ 조인(1만 행 표)        ┆ 0.07       ┆ 0.097      ┆ 0.7  │
│ 정렬(열 2개)           ┆ 10.964     ┆ 0.362      ┆ 30.3 │
│ 문자열 소문자          ┆ 0.052      ┆ 0.015      ┆ 3.6  │
│ 읽기+필터+집계         ┆ 0.195      ┆ 0.073      ┆ 2.7  │
│ 읽기+필터+집계 (lazy)  ┆ 0.183      ┆ 0.025      ┆ 7.3  │
└────────────────────────┴────────────┴────────────┴──────┘
```

`배수`는 pandas 시간을 polars 시간으로 나눈 값이다. 1보다 크면 polars가 빠르다.

### 6.3 결과 읽기

결과는 "polars가 모든 것을 수십 배 빠르게 한다"가 아니다.

- **정렬, 필터, 문자열 처리**는 polars가 크게 빠르다. 여러 코어를 쓰고, 문자열을 Arrow 형식으로 직접 다루기 때문이다. 특히 여러 열 정렬에서 pandas가 유난히 느리다.
- **키 하나짜리 단순 집계, `transform`, 작은 표와의 조인**은 pandas도 충분히 빠르다. 이 정도 크기에서는 비슷하거나 pandas가 조금 앞서기도 한다.
- **CSV 읽기**도 비슷하다. pandas 3.1은 `engine`을 지정하지 않으면 예전 C 엔진보다 빠른 엔진을 고른다. 같은 파일을 `engine="c"`로 읽으면 이 PC에서 0.38초 걸렸다.
- 차이가 가장 큰 것은 **파일에서 시작하는 전체 파이프라인**이다. 지연 실행은 필요한 열만, 조건에 맞는 행만 읽는다. 같은 polars라도 즉시 실행보다 지연 실행이 훨씬 빠르다.

즉 polars의 이득은 개별 연산보다 **파이프라인 전체를 polars에 맡길 때** 커진다. 그리고 그 이득은 데이터가 클수록, 열이 많을수록, 파일에서 시작할수록 커진다.

### 6.4 메모리

:::compare
```python title="pandas"
round(P.memory_usage(deep=True).sum() / 1e6)
```
```text
810
```
```python title="polars"
round(D.estimated_size("mb"))
```
```text
353
```
:::

같은 데이터가 pandas에서 두 배 넘게 크다. pandas는 연산 중간에 복사본을 자주 만들기 때문에 실제로 필요한 메모리 차이는 더 벌어진다. 흔히 pandas는 데이터 크기의 5~10배 메모리가 필요하다고 한다.

## 7. 느려지는 패턴

polars를 써도 pandas 방식으로 짜면 빠르지 않다.

### 7.1 파이썬 함수 적용

`map_elements`는 pandas의 `apply`처럼 행마다 파이썬 함수를 부른다. 병렬도 최적화도 안 된다. 같은 계산을 표현식으로 쓰면 수백 배 빠르다.

```python
small = D.head(1_000_000)
t_udf = best(lambda: small.select(
    pl.col("price").map_elements(lambda x: x * 1.1, return_dtype=pl.Float64)), 3)
t_expr = best(lambda: small.select(pl.col("price") * 1.1), 3)
round(t_udf, 4), round(t_expr, 4), round(t_udf / t_expr)
```
```text
(0.0759, 0.0002, 345)
```

polars는 `map_elements` 안의 람다가 간단하면 표현식으로 바꾸라고 경고(`PolarsInefficientMapWarning`)까지 해 준다. 표현식으로 안 되는 경우는 7편에서 다룬다.

### 7.2 행 단위 반복

`for row in df.iter_rows()`도 피한다. 반복문 안의 조건과 누적은 대부분 `when-then`, `cum_sum`, `over`, `shift`로 바꿀 수 있다.

### 7.3 중간에 pandas로 오가기

polars로 읽고, pandas로 바꿔 몇 줄 처리하고, 다시 polars로 바꾸면 변환 비용에 더해 지연 실행의 최적화가 끊긴다. 바꿔야 한다면 파이프라인 끝에서 한 번만 바꾼다.

### 7.4 너무 이른 collect

`scan` → `collect` → 다시 `lazy()`를 반복하면 최적화 범위가 좁아진다. `collect`는 가능한 한 마지막에 한 번 한다.

### 7.5 자료형

반복되는 문자열은 `Categorical`이나 `Enum`으로, 작은 정수는 `Int32`, `Int16`으로 바꾸면 메모리와 속도 모두 이득이다. 날짜를 문자열로 두지 않는다.

### 7.6 스레드 수

polars는 기본으로 모든 코어를 쓴다. 다른 작업과 나눠 써야 하면 **polars를 불러오기 전에** 환경 변수 `POLARS_MAX_THREADS`를 정한다. 현재 값은 `pl.thread_pool_size()`로 본다.

```python
pl.thread_pool_size()
```
```text
8
```

## 정리

- `scan_*` 또는 `df.lazy()`로 시작해 `collect()`로 끝내면 지연 실행이다. 메서드는 즉시 실행과 같다.
- 지연 실행은 계획 전체를 최적화한다. 필요한 열만 읽고(프로젝션 푸시다운), 읽으면서 거르고(프레디킷 푸시다운), 필요한 행만 읽는다(슬라이스 푸시다운). `explain()`으로 확인한다.
- `collect_schema()`로 실행 전에 열 이름·자료형 오류를 잡는다. 여러 질의는 `collect_all`로 함께 실행한다.
- 메모리보다 큰 데이터는 `collect(engine="streaming")`, 결과가 크면 `sink_parquet`. 자주 거르는 열로 `partition_by` 저장하고 `hive_partitioning`으로 읽는다.
- 1천만 행 실험에서 polars는 정렬, 필터, 문자열, 파일에서 시작하는 파이프라인에서 크게 빨랐고 메모리를 절반 이하로 썼다. CSV 읽기, 키 하나짜리 단순 집계, 작은 조인은 pandas도 비슷했다.
- `map_elements`, 행 반복, 중간의 pandas 변환, 이른 `collect`가 polars를 느리게 만든다.

## 참고자료

- [Polars 사용자 가이드: Lazy API](https://docs.pola.rs/user-guide/lazy/)
- [Polars 사용자 가이드: Query optimization](https://docs.pola.rs/user-guide/lazy/optimizations/)
- [Polars 사용자 가이드: Streaming](https://docs.pola.rs/user-guide/concepts/streaming/)
- [Polars 사용자 가이드: Hive partitioning](https://docs.pola.rs/user-guide/io/hive/)
