---
title: 'polars 시작하기: pandas와 무엇이 다른가, 자료형, 결측, 입출력'
published: 2026-12-03
draft: false
description: 'pandas에 익숙한 사람을 위해 polars의 설계 차이(인덱스 없음, 표현식, Arrow 메모리, 지연 실행)를 정리하고, DataFrame 만들기, 자료형과 형변환, null과 NaN의 구분, CSV·Parquet 입출력, 데이터 살펴보기를 pandas 코드와 나란히 비교했다.'
series: 'pandas에서 polars로'
seriesOrder: 1
tags: ['데이터 전처리', 'Python']
---

pandas는 파이썬 데이터 분석의 표준이지만 단일 스레드로 돌고, 메모리를 많이 쓰고, 인덱스와 `SettingWithCopyWarning` 같은 함정이 있다. [polars](https://pola.rs/)는 Rust로 만든 DataFrame 라이브러리로, 모든 코어를 쓰고 질의를 최적화한 뒤 실행한다. 이 시리즈는 **pandas를 이미 잘 쓰는 사람**이 polars로 같은 일을 하는 법을 익히도록, 왼쪽에 pandas, 오른쪽에 polars 코드를 놓고 비교한다. 화면이 좁으면 pandas가 위, polars가 아래에 온다.

pandas 쪽 DataFrame은 `pdf`, polars 쪽은 `df`로 부른다. 출력은 macOS에서 Python 3.13, pandas 3.1.2, polars 2.2.0으로 실행한 결과다.

## 1. 설계가 어떻게 다른가

문법보다 먼저 생각하는 방식이 다르다. 이 차이를 알고 나면 polars 문법이 왜 그렇게 생겼는지 납득된다.

| | pandas | polars |
|---|---|---|
| 행 식별 | 인덱스(`index`)가 있다 | 인덱스가 없다. 행은 위치로만 구분한다 |
| 연산 방식 | 열(Series)을 꺼내 계산하고 다시 넣는다 | **표현식**(`pl.col(...)`)으로 계산을 기술하고 컨텍스트 안에서 한꺼번에 실행한다 |
| 병렬 처리 | 대부분 단일 스레드 | 기본으로 모든 코어 사용 |
| 메모리 형식 | NumPy 배열(3.0부터 문자열은 Arrow 기반) | Apache Arrow 열 형식 |
| 실행 | 즉시 실행(eager)만 | 즉시 실행과 **지연 실행(lazy)**. 지연 실행은 질의를 최적화한 뒤 돈다 |
| 결측 | `NaN`, `None`, `pd.NA`, `NaT`가 섞여 있다 | 결측은 `null` 하나. `NaN`은 부동소수점 값일 뿐이다 |
| 자료형 | 섞인 값은 `object`로 받아 준다 | 엄격하다. 섞이면 오류를 낸다 |
| 원본 수정 | `inplace=True`, `df["c"] = ...`로 바꾼다 | 모든 연산이 새 DataFrame을 돌려준다 |

polars는 pandas의 대체품이라기보다 **SQL이나 dplyr에 가까운 문법을 가진 DataFrame**이다. `select`, `filter`, `group_by`, `join`이 핵심 동사이고, 동사 안에 표현식을 넣는다.

## 2. 설치와 데이터 준비

```bash
uv pip install polars pandas pyarrow    # 또는 pip install polars pandas pyarrow
```

polars는 외부 의존성이 없다. `pyarrow`는 pandas와 주고받을 때(`to_pandas`, `from_pandas`) 필요하다. 오래된 CPU(AVX2 미지원)에서는 `polars[rtcompat]`을 설치한다.

예제 데이터는 R4DS에서 쓰는 **nycflights13**이다. 2013년 뉴욕 세 공항(JFK, LGA, EWR)에서 출발한 항공편 33만여 건(`flights`)과 항공사(`airlines`), 공항(`airports`), 기체(`planes`), 날씨(`weather`) 표로 이뤄진다. 파이썬 패키지로 받아 CSV로 저장해 둔다. 이 패키지는 오래된 `pkg_resources`를 쓰므로 `setuptools`를 함께 깐다.

```bash
uv pip install nycflights13 "setuptools<81"
python -c "import nycflights13 as nf; [getattr(nf, n).to_csv(f'{n}.csv', index=False) for n in ['flights', 'airlines', 'airports', 'planes', 'weather']]"
```

## 3. 읽어 보기

가장 먼저 해 볼 일은 CSV를 읽는 것이다. 함수 이름이 같다.

:::compare
```python title="pandas"
import pandas as pd

pdf = pd.read_csv("flights.csv")
pdf.shape
```
```text
(336776, 19)
```
```python title="polars"
import polars as pl

df = pl.read_csv("flights.csv")
df.shape
```
```text
(336776, 19)
```
:::

:::compare
```python title="pandas"
pdf[["carrier", "flight", "origin", "dest", "dep_delay"]].head(3)
```
```text
  carrier  flight origin dest  dep_delay
0      UA    1545    EWR  IAH        2.0
1      UA    1714    LGA  IAH        4.0
2      AA    1141    JFK  MIA        2.0
```
```python title="polars"
df.select("carrier", "flight", "origin", "dest", "dep_delay").head(3)
```
```text
shape: (3, 5)
┌─────────┬────────┬────────┬──────┬───────────┐
│ carrier ┆ flight ┆ origin ┆ dest ┆ dep_delay │
│ ---     ┆ ---    ┆ ---    ┆ ---  ┆ ---       │
│ str     ┆ i64    ┆ str    ┆ str  ┆ f64       │
╞═════════╪════════╪════════╪══════╪═══════════╡
│ UA      ┆ 1545   ┆ EWR    ┆ IAH  ┆ 2.0       │
│ UA      ┆ 1714   ┆ LGA    ┆ IAH  ┆ 4.0       │
│ AA      ┆ 1141   ┆ JFK    ┆ MIA  ┆ 2.0       │
└─────────┴────────┴────────┴──────┴───────────┘
```
:::

polars 출력은 맨 위에 모양(`shape`)을, 열 이름 아래에 자료형을 보여 준다. 왼쪽의 0, 1, 2 같은 인덱스 열은 없다.

## 4. DataFrame과 Series 만들기

딕셔너리로 만드는 방법은 똑같다. 행 단위 데이터(딕셔너리의 리스트, 튜플의 리스트)도 받는다.

:::compare
```python title="pandas"
pd.DataFrame({
    "name": ["kim", "lee", "park"],
    "score": [90, 85, None],
})
```
```text
   name  score
0   kim   90.0
1   lee   85.0
2  park    NaN
```
```python title="polars"
pl.DataFrame({
    "name": ["kim", "lee", "park"],
    "score": [90, 85, None],
})
```
```text
shape: (3, 2)
┌──────┬───────┐
│ name ┆ score │
│ ---  ┆ ---   │
│ str  ┆ i64   │
╞══════╪═══════╡
│ kim  ┆ 90    │
│ lee  ┆ 85    │
│ park ┆ null  │
└──────┴───────┘
```
:::

여기서 벌써 차이가 보인다. pandas는 `None` 하나 때문에 정수 열을 `float64`로 바꾸고 `NaN`을 넣었다. polars는 정수(`i64`)를 유지하고 그 자리를 `null`로 둔다. 정수 열에 결측이 생겨도 자료형이 바뀌지 않는다.

:::compare
```python title="pandas"
rows = [(1, "x"), (2, "y")]
pd.DataFrame(rows, columns=["a", "b"])
```
```text
   a  b
0  1  x
1  2  y
```
```python title="polars"
rows = [(1, "x"), (2, "y")]
pl.DataFrame(rows, schema=["a", "b"], orient="row")
```
```text
shape: (2, 2)
┌─────┬─────┐
│ a   ┆ b   │
│ --- ┆ --- │
│ i64 ┆ str │
╞═════╪═════╡
│ 1   ┆ x   │
│ 2   ┆ y   │
└─────┴─────┘
```
:::

`schema`에 딕셔너리를 주면 자료형까지 정한다. pandas의 `dtype=`에 해당한다.

:::compare
```python title="pandas"
pd.DataFrame({"a": [1, 2]}, dtype="int32").dtypes
```
```text
a    int32
dtype: object
```
```python title="polars"
pl.DataFrame({"a": [1, 2]}, schema={"a": pl.Int32}).schema
```
```text
Schema({'a': Int32})
```
:::

Series도 있다. 다만 polars에서 Series를 직접 다룰 일은 pandas보다 훨씬 적다. 대부분의 계산을 표현식으로 하기 때문이다.

:::compare
```python title="pandas"
s = pd.Series([3, 1, 2], name="x")
s.sort_values().tolist()
```
```text
[1, 2, 3]
```
```python title="polars"
s = pl.Series("x", [3, 1, 2])
s.sort().to_list()
```
```text
[1, 2, 3]
```
:::

### pandas와 주고받기

이미 pandas로 짠 코드가 있으면 경계에서 바꿔 쓰면 된다. 변환은 Arrow를 거치므로 빠르다.

```python
small = pd.DataFrame({"a": [1, 2, None], "b": ["x", "y", "z"]})
pl.from_pandas(small)       # pandas -> polars, NaN은 null이 된다
```
```text
shape: (3, 2)
┌──────┬─────┐
│ a    ┆ b   │
│ ---  ┆ --- │
│ f64  ┆ str │
╞══════╪═════╡
│ 1.0  ┆ x   │
│ 2.0  ┆ y   │
│ null ┆ z   │
└──────┴─────┘
```

```python
pl.from_pandas(small).to_pandas().dtypes      # polars -> pandas (NumPy 자료형)
```
```text
a    float64
b        str
dtype: object
```

`to_pandas(use_pyarrow_extension_array=True)`를 주면 pandas 쪽도 Arrow 자료형(`int64[pyarrow]`)으로 받아 복사를 줄이고 정수 결측을 지킨다.

## 5. 자료형

### 5.1 대응표

| 종류 | pandas | polars |
|---|---|---|
| 정수 | `int64`, `Int64`(결측 허용) | `Int8`~`Int64`, `UInt8`~`UInt64`, `Int128` (모두 결측 허용) |
| 실수 | `float64` | `Float32`, `Float64` |
| 고정소수점 | 없음(`object`에 `Decimal`) | `Decimal` |
| 문자열 | `str`(3.0부터 기본), `object` | `String` |
| 범주 | `category` | `Categorical`, `Enum` |
| 논리 | `bool`, `boolean` | `Boolean` |
| 날짜·시각 | `datetime64[ns]`, `datetime64[ns, tz]` | `Date`, `Datetime(time_unit, time_zone)`, `Time` |
| 시간 간격 | `timedelta64[ns]` | `Duration` |
| 중첩 | 없음(`object`에 리스트) | `List`, `Array`, `Struct` |
| 아무거나 | `object` | `Object`(거의 쓰지 않는다) |

polars에는 `object`로 도망갈 곳이 사실상 없다. 대신 리스트와 구조체를 정식 자료형으로 다룬다(3편에서 다룬다).

### 5.2 엄격한 자료형

pandas는 정수와 문자열이 섞이면 `object`로 받아 준다. polars는 오류를 낸다. 처음에는 불편하지만, 읽을 때 잘못 들어온 값을 바로 알 수 있다.

:::compare
```python title="pandas"
pd.DataFrame({"a": [1, "x"]}).dtypes
```
```text
a    object
dtype: object
```
```python title="polars"
pl.DataFrame({"a": [1, "x"]})
```
```text
TypeError: unexpected value while building Series of type Int64; found value of type String: "x"
```
:::

형변환은 `cast`다. 바꿀 수 없는 값이 있으면 오류를 내고, `strict=False`를 주면 그 값을 `null`로 둔다. pandas의 `pd.to_numeric(errors="coerce")`에 해당한다.

:::compare
```python title="pandas"
pd.to_numeric(pd.Series(["1", "x"]), errors="coerce")
```
```text
0    1.0
1    NaN
dtype: float64
```
```python title="polars"
pl.Series(["1", "x"]).cast(pl.Int64, strict=False)
```
```text
shape: (2,)
Series: '' [i64]
[
	1
	null
]
```
:::

```python
pl.Series(["1", "x"]).cast(pl.Int64)
```
```text
InvalidOperationError: conversion from `str` to `i64` failed in column '' for 1 out of 2 values: ["x"]
```

## 6. 결측: null과 NaN은 다르다

polars를 쓸 때 가장 먼저 부딪히는 차이다. pandas에서 `NaN`은 "결측"을 뜻하지만, polars에서 `NaN`은 0/0 같은 **부동소수점 값**이고 결측은 `null`이다.

:::compare
```python title="pandas"
import numpy as np

p = pd.Series([1.0, None, np.nan])
p.isna().tolist(), p.mean()
```
```text
([False, True, True], np.float64(1.0))
```
```python title="polars"
s = pl.Series([1.0, None, float("nan")])
s.is_null().to_list(), s.is_nan().to_list(), s.mean()
```
```text
([False, True, False], [False, None, True], nan)
```
:::

pandas는 `None`과 `NaN`을 둘 다 결측으로 보고 평균에서 뺀다. polars는 `null`만 빼고 `NaN`은 계산에 넣으므로 평균이 `NaN`이 된다. `NaN`을 결측으로 다루고 싶으면 `fill_nan(None)`으로 `null`로 바꾼다.

```python
s.fill_nan(None).mean()
```
```text
1.0
```

실제 데이터에서 `NaN`이 생기는 경로는 대개 두 가지다. pandas에서 넘어온 데이터(`pl.from_pandas`는 기본으로 `NaN`을 `null`로 바꿔 준다)와 0/0 같은 계산 결과다. CSV를 polars로 읽으면 빈 칸은 `null`이 된다.

## 7. 파일 읽고 쓰기

### 7.1 CSV

옵션 이름이 조금씩 다르다.

| 하는 일 | pandas `read_csv` | polars `read_csv` |
|---|---|---|
| 일부 열만 | `usecols=` | `columns=` |
| 자료형 지정 | `dtype=` | `schema_overrides=` (일부), `schema=` (전체) |
| 결측 표시 | `na_values=` | `null_values=` |
| 날짜 파싱 | `parse_dates=` | `try_parse_dates=True` |
| 앞 n행만 | `nrows=` | `n_rows=` |
| 구분자 | `sep=` | `separator=` |
| 인코딩 | `encoding="cp949"` | `encoding="utf8-lossy"` 또는 미리 UTF-8로 변환 |
| 자료형 추론 행 수 | 전체 | `infer_schema_length=100`(기본), `None`이면 전체 |

마지막 줄이 중요하다. polars는 기본으로 **앞 100행만 보고** 자료형을 정한다. 101행부터 다른 형식의 값이 나오면 오류가 난다. 그럴 때는 `infer_schema_length=None`이나 `schema_overrides`로 해결한다.

:::compare
```python title="pandas"
pdf = pd.read_csv(
    "flights.csv",
    usecols=["time_hour", "carrier", "dep_delay"],
    dtype={"carrier": "category"},
    parse_dates=["time_hour"],
)
pdf.dtypes
```
```text
dep_delay                float64
carrier                 category
time_hour    datetime64[us, UTC]
dtype: object
```
```python title="polars"
df = pl.read_csv(
    "flights.csv",
    columns=["time_hour", "carrier", "dep_delay"],
    schema_overrides={"carrier": pl.Categorical},
    try_parse_dates=True,
)
df.schema
```
```text
Schema({'time_hour': Datetime(time_unit='us', time_zone='UTC'), 'carrier': Categorical, 'dep_delay': Float64})
```
:::

`try_parse_dates=True`는 날짜처럼 생긴 문자열 열을 모두 찾아 날짜로 바꾼다. 시간대 표시(`Z`)까지 읽어서 `Datetime(us, UTC)`가 됐다. 한글 CSV가 `cp949`라면 polars는 직접 읽지 못하므로 파이썬에서 디코딩해 넘기거나(`pl.read_csv(open(path, encoding="cp949").read().encode())`) 미리 UTF-8로 바꿔 둔다.

### 7.2 Parquet과 그 밖의 형식

분석용으로 저장할 때는 Parquet이 낫다. 자료형이 그대로 보존되고 작고 빠르다. 쓰는 법은 pandas와 같다.

:::compare
```python title="pandas"
pdf = pd.read_csv("flights.csv")
pdf.to_parquet("flights_pd.parquet")
pd.read_parquet("flights_pd.parquet").shape
```
```text
(336776, 19)
```
```python title="polars"
df = pl.read_csv("flights.csv", try_parse_dates=True)
df.write_parquet("flights.parquet")
pl.read_parquet("flights.parquet").shape
```
```text
(336776, 19)
```
:::

| 형식 | pandas | polars |
|---|---|---|
| CSV | `read_csv`, `to_csv` | `read_csv`, `write_csv`, `scan_csv` |
| Parquet | `read_parquet`, `to_parquet` | `read_parquet`, `write_parquet`, `scan_parquet` |
| JSON 줄 단위 | `read_json(lines=True)` | `read_ndjson`, `write_ndjson`, `scan_ndjson` |
| JSON | `read_json` | `read_json`, `write_json` |
| Excel | `read_excel` | `read_excel` (`fastexcel` 필요), `write_excel` (`xlsxwriter` 필요) |
| 데이터베이스 | `read_sql` | `read_database`, `read_database_uri`, `write_database` |
| Arrow IPC/Feather | `read_feather` | `read_ipc`, `write_ipc`, `scan_ipc` |
| 클라우드(S3 등) | `fsspec` 경유 | 경로에 `s3://` 그대로 |

`scan_`으로 시작하는 함수는 파일을 바로 읽지 않고 **지연 실행 계획(LazyFrame)을** 만든다. 필요한 열과 행만 읽도록 최적화되므로 큰 파일일수록 차이가 크다. 6편에서 자세히 다룬다.

여러 파일을 한 번에 읽을 때 pandas는 반복문과 `concat`이 필요하지만 polars는 글롭 패턴을 받는다.

```python
pl.read_csv("data/2024-*.csv")         # 여러 CSV를 세로로 이어 읽는다
pl.scan_parquet("data/**/*.parquet")   # 하위 폴더까지
```

## 8. 데이터 살펴보기

### 8.1 구조

pandas의 `info()`에 해당하는 것이 `glimpse()`다. 열이 세로로 나열되므로 열이 많을 때 보기 좋다.

:::compare
```python title="pandas"
pdf.info()
```
```text
<class 'pandas.DataFrame'>
RangeIndex: 336776 entries, 0 to 336775
Data columns (total 19 columns):
 #   Column          Non-Null Count   Dtype  
---  ------          --------------   -----  
 0   year            336776 non-null  int64  
 1   month           336776 non-null  int64  
 2   day             336776 non-null  int64  
 3   dep_time        328521 non-null  float64
 4   sched_dep_time  336776 non-null  int64  
 5   dep_delay       328521 non-null  float64
 6   arr_time        328063 non-null  float64
 7   sched_arr_time  336776 non-null  int64  
 8   arr_delay       327346 non-null  float64
 9   carrier         336776 non-null  str    
 10  flight          336776 non-null  int64  
 11  tailnum         334264 non-null  str    
 12  origin          336776 non-null  str    
 13  dest            336776 non-null  str    
 14  air_time        327346 non-null  float64
 15  distance        336776 non-null  int64  
 16  hour            336776 non-null  int64  
 17  minute          336776 non-null  int64  
 18  time_hour       336776 non-null  str    
dtypes: float64(5), int64(9), str(5)
memory usage: 59.8 MB
```
```python title="polars"
df.glimpse(max_items_per_column=3)
```
```text
Rows: 336776
Columns: 19
$ year                         <i64> 2013, 2013, 2013
$ month                        <i64> 1, 1, 1
$ day                          <i64> 1, 1, 1
$ dep_time                     <f64> 517.0, 533.0, 542.0
$ sched_dep_time               <i64> 515, 529, 540
$ dep_delay                    <f64> 2.0, 4.0, 2.0
$ arr_time                     <f64> 830.0, 850.0, 923.0
$ sched_arr_time               <i64> 819, 830, 850
$ arr_delay                    <f64> 11.0, 20.0, 33.0
$ carrier                      <str> 'UA', 'UA', 'AA'
$ flight                       <i64> 1545, 1714, 1141
$ tailnum                      <str> 'N14228', 'N24211', 'N619AA'
$ origin                       <str> 'EWR', 'LGA', 'JFK'
$ dest                         <str> 'IAH', 'IAH', 'MIA'
$ air_time                     <f64> 227.0, 227.0, 160.0
$ distance                     <i64> 1400, 1416, 1089
$ hour                         <i64> 5, 5, 5
$ minute                       <i64> 15, 29, 40
$ time_hour      <datetime[μs, UTC]> 2013-01-01 10:00:00+00:00, 2013-01-01 10:00:00+00:00, 2013-01-01 10:00:00+00:00
```
:::

pandas 3.0에서는 문자열 열이 `object`가 아니라 `str`로 나온다. 다만 `time_hour`처럼 날짜도 문자열로 남는다. polars는 위에서 `try_parse_dates=True`로 읽었으므로 `datetime`이다.

| 하는 일 | pandas | polars |
|---|---|---|
| 행·열 수 | `shape`, `len(pdf)` | `shape`, `height`, `width`, `len(df)` |
| 열 이름 | `columns` | `columns` |
| 자료형 | `dtypes` | `schema`, `dtypes` |
| 앞뒤 | `head()`, `tail()` | `head()`, `tail()` |
| 무작위 표본 | `sample(n)` | `sample(n)` |
| 요약 통계 | `describe()` | `describe()` |
| 결측 수 | `isna().sum()` | `null_count()` |
| 고유값 수 | `nunique()` | `n_unique()` (열마다는 `select(pl.all().n_unique())`) |
| 메모리 | `memory_usage(deep=True).sum()` | `estimated_size("mb")` |

### 8.2 요약 통계와 결측

:::compare
```python title="pandas"
pdf[["dep_delay", "arr_delay", "air_time"]].describe()
```
```text
           dep_delay      arr_delay       air_time
count  328521.000000  327346.000000  327346.000000
mean       12.639070       6.895377     150.686460
std        40.210061      44.633292      93.688305
min       -43.000000     -86.000000      20.000000
25%        -5.000000     -17.000000      82.000000
50%        -2.000000      -5.000000     129.000000
75%        11.000000      14.000000     192.000000
max      1301.000000    1272.000000     695.000000
```
```python title="polars"
df.select("dep_delay", "arr_delay", "air_time").describe()
```
```text
shape: (9, 4)
┌────────────┬───────────┬───────────┬───────────┐
│ statistic  ┆ dep_delay ┆ arr_delay ┆ air_time  │
│ ---        ┆ ---       ┆ ---       ┆ ---       │
│ str        ┆ f64       ┆ f64       ┆ f64       │
╞════════════╪═══════════╪═══════════╪═══════════╡
│ count      ┆ 328521.0  ┆ 327346.0  ┆ 327346.0  │
│ null_count ┆ 8255.0    ┆ 9430.0    ┆ 9430.0    │
│ mean       ┆ 12.63907  ┆ 6.895377  ┆ 150.68646 │
│ std        ┆ 40.210061 ┆ 44.633292 ┆ 93.688305 │
│ min        ┆ -43.0     ┆ -86.0     ┆ 20.0      │
│ 25%        ┆ -5.0      ┆ -17.0     ┆ 82.0      │
│ 50%        ┆ -2.0      ┆ -5.0      ┆ 129.0     │
│ 75%        ┆ 11.0      ┆ 14.0      ┆ 192.0     │
│ max        ┆ 1301.0    ┆ 1272.0    ┆ 695.0     │
└────────────┴───────────┴───────────┴───────────┘
```
:::

polars의 `describe()`는 `null_count` 행을 함께 보여 준다. 사분위수 계산 방식도 다르다. pandas는 두 값 사이를 선형 보간하고, polars는 가장 가까운 실제 값을 고른다. 그래서 값이 적은 열에서는 25%, 75% 값이 다를 수 있다(7편의 주의점에서 다룬다).

열별 결측 수는 이렇다. polars는 모든 열을 가진 1행짜리 DataFrame을 돌려준다.

:::compare
```python title="pandas"
na = pdf.isna().sum()
na[na > 0]
```
```text
dep_time     8255
dep_delay    8255
arr_time     8713
arr_delay    9430
tailnum      2512
air_time     9430
dtype: int64
```
```python title="polars"
df.null_count().select("dep_time", "dep_delay", "arr_delay", "air_time", "tailnum")
```
```text
shape: (1, 5)
┌──────────┬───────────┬───────────┬──────────┬─────────┐
│ dep_time ┆ dep_delay ┆ arr_delay ┆ air_time ┆ tailnum │
│ ---      ┆ ---       ┆ ---       ┆ ---      ┆ ---     │
│ u32      ┆ u32       ┆ u32       ┆ u32      ┆ u32     │
╞══════════╪═══════════╪═══════════╪══════════╪═════════╡
│ 8255     ┆ 8255      ┆ 9430      ┆ 9430     ┆ 2512    │
└──────────┴───────────┴───────────┴──────────┴─────────┘
```
:::

### 8.3 메모리

:::compare
```python title="pandas"
float(round(pdf.memory_usage(deep=True).sum() / 1e6, 1))
```
```text
62.7
```
```python title="polars"
round(df.estimated_size("mb"), 1)
```
```text
43.2
```
:::

같은 데이터인데 polars 쪽이 작다. 차이의 대부분은 `time_hour`다. pandas는 이 열을 `2013-01-01T10:00:00Z` 같은 문자열로 들고 있고, polars는 8바이트 정수인 `Datetime`으로 들고 있다.

## 9. 인덱스가 없다는 것

pandas의 인덱스는 행 이름표다. `loc`, `set_index`, `reset_index`, 정렬 맞춤(alignment)이 모두 인덱스에서 나온다. polars에는 이것이 없다. 행은 0부터 시작하는 위치뿐이다.

![pandas는 행 순서가 달라도 같은 인덱스끼리 더하고, polars는 같은 위치의 행끼리 더하는 것을 비교한 그림](./figures/fig-pl-index.svg)

:::compare
```python title="pandas"
psmall = pd.DataFrame({"a": [10, 20, 30], "b": ["x", "y", "z"]})
psmall.iloc[1].to_dict()
```
```text
{'a': 20, 'b': 'y'}
```
```python title="polars"
small = pl.DataFrame({"a": [10, 20, 30], "b": ["x", "y", "z"]})
small.row(1, named=True)
```
```text
{'a': 20, 'b': 'y'}
```
:::

값 하나를 꺼낼 때는 `item(행, 열)`이나 열을 꺼낸 뒤 위치로 고른다.

:::compare
```python title="pandas"
psmall.loc[1, "a"], psmall["a"].iloc[1]
```
```text
(np.int64(20), np.int64(20))
```
```python title="polars"
small.item(1, "a"), small["a"][1]
```
```text
(20, 20)
```
:::

`row(i)`는 튜플로, `named=True`를 주면 딕셔너리로 돌려준다. 행 번호가 열로 필요하면 `with_row_index()`로 만든다. pandas의 `reset_index()`와 비슷하다.

```python
small.with_row_index("id")
```
```text
shape: (3, 3)
┌─────┬─────┬─────┐
│ id  ┆ a   ┆ b   │
│ --- ┆ --- ┆ --- │
│ u32 ┆ i64 ┆ str │
╞═════╪═════╪═════╡
│ 0   ┆ 10  ┆ x   │
│ 1   ┆ 20  ┆ y   │
│ 2   ┆ 30  ┆ z   │
└─────┴─────┴─────┘
```

polars도 `df["a"]`, `df[0]`, `df[1:3]` 같은 대괄호 접근을 지원한다. 하지만 이것은 탐색용이다. 분석 코드는 2편의 `select`와 `filter`로 쓴다. 대괄호 접근은 지연 실행에서 쓸 수 없고, 최적화도 받지 못한다.

인덱스가 없으니 사라지는 것들이 있다.

- `set_index` / `reset_index`가 필요 없다. 그룹 키는 결과에서 그냥 열로 남는다.
- 두 Series를 더할 때 인덱스로 줄을 맞추는(alignment) 일이 없다. 같은 위치끼리 계산한다.
- `MultiIndex`가 없다. 대신 키 열 여러 개를 쓴다.
- `SettingWithCopyWarning`과 `inplace=True`가 없다. 연산은 원본을 건드리지 않고 새 DataFrame을 돌려준다. 열을 바꾼 결과는 다시 이름에 대입한다(`df = df.with_columns(...)`).

## 10. 출력 설정

pandas의 `pd.set_option`에 해당하는 것이 `pl.Config`다. 전역으로 바꾸거나 `with` 블록 안에서만 바꿀 수 있다.

:::compare
```python title="pandas"
pd.set_option("display.max_rows", 20)
pd.set_option("display.max_columns", 30)
pd.set_option("display.max_colwidth", 50)
```
```python title="polars"
pl.Config.set_tbl_rows(20)
pl.Config.set_tbl_cols(30)
pl.Config.set_fmt_str_lengths(50)
```
:::

```python
with pl.Config(tbl_rows=4, tbl_hide_dataframe_shape=True, tbl_hide_column_data_types=True):
    print(df.select("carrier", "dest", "distance"))
```
```text
┌─────────┬──────┬──────────┐
│ carrier ┆ dest ┆ distance │
╞═════════╪══════╪══════════╡
│ UA      ┆ IAH  ┆ 1400     │
│ UA      ┆ IAH  ┆ 1416     │
│ …       ┆ …    ┆ …        │
│ MQ      ┆ CLE  ┆ 419      │
│ MQ      ┆ RDU  ┆ 431      │
└─────────┴──────┴──────────┘
```

## 정리

- polars는 인덱스가 없고, 표현식으로 계산을 기술하며, 모든 코어를 쓰고, 지연 실행으로 질의를 최적화한다.
- 자료형이 엄격하다. 정수 열에 결측이 생겨도 정수로 남고, 섞인 값은 오류를 낸다. 형변환은 `cast`, 실패를 허용하려면 `strict=False`.
- 결측은 `null` 하나다. `NaN`은 부동소수점 값이라 평균 등에 그대로 들어간다. `fill_nan(None)`으로 `null`로 바꾼다.
- 읽기·쓰기 함수 이름은 pandas와 비슷하다(`read_csv`, `write_parquet`). `scan_*`은 지연 실행 계획을 만든다. CSV 자료형 추론은 앞 100행만 본다.
- `info()`는 `glimpse()`, `isna().sum()`은 `null_count()`, `loc`/`iloc`은 `row`, `item`, 그리고 2편의 `filter`로 바뀐다.

## 참고자료

- [Polars 사용자 가이드](https://docs.pola.rs/user-guide/)
- [Polars 사용자 가이드: Coming from Pandas](https://docs.pola.rs/user-guide/migration/pandas/)
- [Polars API 문서](https://docs.pola.rs/api/python/stable/reference/)
- [pandas 3.0 변경 사항](https://pandas.pydata.org/docs/whatsnew/v3.0.0.html)
