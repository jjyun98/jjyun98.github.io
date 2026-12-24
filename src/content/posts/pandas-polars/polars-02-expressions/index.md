---
title: 'polars 표현식: select, with_columns, filter로 열과 행 다루기'
published: 2026-12-04
draft: false
description: 'polars의 핵심인 표현식과 컨텍스트를 pandas 코드와 나란히 비교했다. 열 고르기와 셀렉터, 새 열 만들기, 조건 필터, when-then-otherwise, 값 바꾸기, 정렬과 중복 제거, 결측 채우기, 형변환, 가로 방향 계산, 메서드 체이닝을 다룬다.'
series: 'pandas에서 polars로'
seriesOrder: 2
tags: ['데이터 전처리', 'Python']
---

pandas에서는 `df["c"]`로 열을 꺼내 계산하고 `df["new"] = ...`로 다시 넣는다. polars에서는 **표현식**으로 "무엇을 계산할지"를 적고, `select`, `with_columns`, `filter` 같은 **컨텍스트**에 넘겨서 한꺼번에 실행한다. 이 글은 이 방식을 pandas의 익숙한 코드와 맞대어 익힌다. pandas 쪽은 `pdf`, polars 쪽은 `df`다.

```python
import pandas as pd
import polars as pl

pdf = pd.read_csv("flights.csv", parse_dates=["time_hour"])
df = pl.read_csv("flights.csv", try_parse_dates=True)
```

## 1. 표현식과 컨텍스트

`pl.col("dep_delay")`는 값이 아니라 **계산 방법**이다. 어떤 DataFrame에도 묶여 있지 않다.

```python
expr = (pl.col("dep_delay") / 60).round(1)
expr
```
```text
<Expr ['[(col("dep_delay")) / (dyn int…'] at 0x11174F110>
```

이 표현식을 컨텍스트에 넣어야 비로소 계산된다.

| 컨텍스트 | 하는 일 | pandas에서 비슷한 것 |
|---|---|---|
| `select(...)` | 표현식 결과만 남긴다 | `pdf[[...]]`, 새 DataFrame 만들기 |
| `with_columns(...)` | 기존 열에 결과를 더하거나 덮어쓴다 | `pdf.assign(...)`, `pdf["c"] = ...` |
| `filter(...)` | 조건이 참인 행만 남긴다 | `pdf[조건]`, `pdf.query(...)` |
| `group_by(...).agg(...)` | 그룹별로 표현식을 계산한다 | `pdf.groupby(...).agg(...)` (4편) |

![표현식 하나를 select, with_columns, filter, group_by().agg에 넣었을 때 결과 표의 모양이 어떻게 달라지는지 보여 주는 그림](./figures/fig-pl-context.svg)

```python
df.select(expr.alias("dep_delay_h")).head(3)
```
```text
shape: (3, 1)
┌─────────────┐
│ dep_delay_h │
│ ---         │
│ f64         │
╞═════════════╡
│ 0.0         │
│ 0.1         │
│ 0.0         │
└─────────────┘
```

이 방식의 장점은 세 가지다.

1. 한 컨텍스트 안의 표현식들은 **병렬로** 계산된다.
2. polars가 계산 전체를 보고 **최적화**한다(지연 실행에서 특히).
3. 같은 표현식을 여러 곳(`select`, `group_by`, `over`)에서 **재사용**한다.

## 2. 열 고르기: select

### 2.1 이름으로

:::compare
```python title="pandas"
pdf[["carrier", "dep_delay"]].head(3)
```
```text
  carrier  dep_delay
0      UA        2.0
1      UA        4.0
2      AA        2.0
```
```python title="polars"
df.select("carrier", "dep_delay").head(3)
```
```text
shape: (3, 2)
┌─────────┬───────────┐
│ carrier ┆ dep_delay │
│ ---     ┆ ---       │
│ str     ┆ f64       │
╞═════════╪═══════════╡
│ UA      ┆ 2.0       │
│ UA      ┆ 4.0       │
│ AA      ┆ 2.0       │
└─────────┴───────────┘
```
:::

`select`는 문자열 대신 표현식도 받는다. 고르면서 계산하고 이름을 바꿀 수 있다. 이름을 바꾸는 방법은 `alias`와 키워드 인자 두 가지다.

:::compare
```python title="pandas"
pd.DataFrame({
    "carrier": pdf["carrier"],
    "delay_h": pdf["dep_delay"] / 60,
}).head(3)
```
```text
  carrier   delay_h
0      UA  0.033333
1      UA  0.066667
2      AA  0.033333
```
```python title="polars"
df.select(
    "carrier",
    delay_h=pl.col("dep_delay") / 60,
).head(3)
```
```text
shape: (3, 2)
┌─────────┬──────────┐
│ carrier ┆ delay_h  │
│ ---     ┆ ---      │
│ str     ┆ f64      │
╞═════════╪══════════╡
│ UA      ┆ 0.033333 │
│ UA      ┆ 0.066667 │
│ AA      ┆ 0.033333 │
└─────────┴──────────┘
```
:::

열 하나를 Series로 꺼내려면 `get_column` 또는 `df["c"]`, 표현식 결과를 Series로 받으려면 `select` 뒤에 `to_series()`를 붙인다.

### 2.2 여러 열을 한꺼번에: 정규식, 자료형, 셀렉터

`pl.col`은 여러 이름, 정규식(`^...$`), 자료형을 받는다. 표현식은 고른 열마다 따로 적용된다.

:::compare
```python title="pandas"
pdf.filter(regex="_delay$").mean()
```
```text
dep_delay    12.639070
arr_delay     6.895377
dtype: float64
```
```python title="polars"
df.select(pl.col("^.*_delay$").mean())
```
```text
shape: (1, 2)
┌───────────┬───────────┐
│ dep_delay ┆ arr_delay │
│ ---       ┆ ---       │
│ f64       ┆ f64       │
╞═══════════╪═══════════╡
│ 12.63907  ┆ 6.895377  │
└───────────┴───────────┘
```
:::

:::compare
```python title="pandas"
pdf.select_dtypes("float").columns.tolist()
```
```text
['dep_time', 'dep_delay', 'arr_time', 'arr_delay', 'air_time']
```
```python title="polars"
df.select(pl.col(pl.Float64)).columns
```
```text
['dep_time', 'dep_delay', 'arr_time', 'arr_delay', 'air_time']
```
:::

더 강력한 것은 **셀렉터**(`polars.selectors`)다. 자료형, 이름 패턴을 집합처럼 더하고(`|`), 빼고(`-`), 겹치고(`&`), 뒤집을(`~`) 수 있다.

```python
import polars.selectors as cs

df.select(cs.numeric() - cs.by_name("year", "month", "day")).columns
```
```text
['dep_time', 'sched_dep_time', 'dep_delay', 'arr_time', 'sched_arr_time', 'arr_delay', 'flight', 'air_time', 'distance', 'hour', 'minute']
```

```python
df.select(cs.starts_with("dep_") | cs.string()).columns
```
```text
['dep_time', 'dep_delay', 'carrier', 'tailnum', 'origin', 'dest']
```

| 셀렉터 | 고르는 열 |
|---|---|
| `cs.numeric()`, `cs.integer()`, `cs.float()` | 숫자, 정수, 실수 |
| `cs.string()`, `cs.boolean()`, `cs.temporal()`, `cs.datetime()` | 문자열, 논리, 날짜·시각 |
| `cs.starts_with()`, `cs.ends_with()`, `cs.contains()`, `cs.matches()` | 이름 패턴 |
| `cs.by_name()`, `cs.by_dtype()`, `cs.by_index()` | 이름, 자료형, 위치 |
| `cs.first()`, `cs.last()`, `cs.all()` | 처음, 마지막, 전부 |

빼고 고르는 것은 `pl.all().exclude(...)` 또는 `drop`이다.

:::compare
```python title="pandas"
pdf.drop(columns=["year", "time_hour"]).shape
```
```text
(336776, 17)
```
```python title="polars"
df.drop("year", "time_hour").shape
```
```text
(336776, 17)
```
:::

### 2.3 여러 열에 같은 계산, 이름 붙이기

여러 열에 같은 계산을 하면 결과 이름이 원래 이름과 같아 충돌한다. `name.suffix`, `name.prefix`, `name.map`으로 이름을 바꾼다.

:::compare
```python title="pandas"
cols = ["dep_delay", "arr_delay"]
pdf[cols].mean().add_suffix("_mean")
```
```text
dep_delay_mean    12.639070
arr_delay_mean     6.895377
dtype: float64
```
```python title="polars"
df.select(
    pl.col("dep_delay", "arr_delay").mean().name.suffix("_mean")
)
```
```text
shape: (1, 2)
┌────────────────┬────────────────┐
│ dep_delay_mean ┆ arr_delay_mean │
│ ---            ┆ ---            │
│ f64            ┆ f64            │
╞════════════════╪════════════════╡
│ 12.63907       ┆ 6.895377       │
└────────────────┴────────────────┘
```
:::

## 3. 열 만들기와 바꾸기: with_columns

`with_columns`는 원래 열을 모두 두고 결과를 더한다. 이름이 같으면 덮어쓴다. pandas의 `assign`과 같다.

:::compare
```python title="pandas"
out = pdf.assign(
    gain=pdf["dep_delay"] - pdf["arr_delay"],
    speed=pdf["distance"] / pdf["air_time"] * 60,
)
out[["gain", "speed"]].head(3)
```
```text
   gain       speed
0  -9.0  370.044053
1 -16.0  374.273128
2 -31.0  408.375000
```
```python title="polars"
out = df.with_columns(
    gain=pl.col("dep_delay") - pl.col("arr_delay"),
    speed=pl.col("distance") / pl.col("air_time") * 60,
)
out.select("gain", "speed").head(3)
```
```text
shape: (3, 2)
┌───────┬────────────┐
│ gain  ┆ speed      │
│ ---   ┆ ---        │
│ f64   ┆ f64        │
╞═══════╪════════════╡
│ -9.0  ┆ 370.044053 │
│ -16.0 ┆ 374.273128 │
│ -31.0 ┆ 408.375    │
└───────┴────────────┘
```
:::

### 3.1 같은 호출에서 만든 열은 쓸 수 없다

`with_columns` 안의 표현식은 모두 **원래 DataFrame을 보고 동시에** 계산된다. 그래서 같은 호출 안에서 방금 만든 열을 쓰면 오류가 난다. pandas의 `assign`은 순서대로 계산하므로 되는 코드다.

:::compare
```python title="pandas"
pdf.assign(
    gain=pdf["dep_delay"] - pdf["arr_delay"],
    gain2=lambda d: d["gain"] * 2,
)[["gain", "gain2"]].head(2)
```
```text
   gain  gain2
0  -9.0  -18.0
1 -16.0  -32.0
```
```python title="polars"
df.with_columns(
    gain=pl.col("dep_delay") - pl.col("arr_delay"),
    gain2=pl.col("gain") * 2,
)
```
```text
ColumnNotFoundError: unable to find column "gain"
```
:::

`with_columns`를 두 번 이어 쓰면 된다.

```python
(
    df.with_columns(gain=pl.col("dep_delay") - pl.col("arr_delay"))
    .with_columns(gain2=pl.col("gain") * 2)
    .select("gain", "gain2")
    .head(2)
)
```
```text
shape: (2, 2)
┌───────┬───────┐
│ gain  ┆ gain2 │
│ ---   ┆ ---   │
│ f64   ┆ f64   │
╞═══════╪═══════╡
│ -9.0  ┆ -18.0 │
│ -16.0 ┆ -32.0 │
└───────┴───────┘
```

### 3.2 상수 열과 원본 수정

상수는 `pl.lit`로 감싼다. 문자열을 그냥 쓰면 열 이름으로 해석되기 때문이다.

:::compare
```python title="pandas"
pdf2 = pdf.copy()
pdf2["source"] = "nyc"
pdf2["source"].head(2).tolist()
```
```text
['nyc', 'nyc']
```
```python title="polars"
df2 = df.with_columns(source=pl.lit("nyc"))
df2["source"].head(2).to_list()
```
```text
['nyc', 'nyc']
```
:::

pandas에서는 `pdf["c"] = ...`가 원본을 바꾼다. polars는 원본을 바꾸지 않으므로 항상 결과를 다시 대입한다. `copy()`가 필요 없고, 원본이 의도치 않게 바뀔 일도 없다.

### 3.3 이름 바꾸기와 열 순서

:::compare
```python title="pandas"
pdf.rename(columns={"dep_delay": "delay"}).columns[:6].tolist()
```
```text
['year', 'month', 'day', 'dep_time', 'sched_dep_time', 'delay']
```
```python title="polars"
df.rename({"dep_delay": "delay"}).columns[:6]
```
```text
['year', 'month', 'day', 'dep_time', 'sched_dep_time', 'delay']
```
:::

열 순서를 바꾸려면 `select`로 원하는 순서대로 고른다. 일부만 앞으로 옮길 때는 셀렉터가 편하다.

```python
df.select("carrier", "flight", cs.exclude("carrier", "flight")).columns[:5]
```
```text
['carrier', 'flight', 'year', 'month', 'day']
```

## 4. 행 고르기: filter

### 4.1 조건

조건이 여럿이면 쉼표로 나열한다. 모두 `&`로 묶은 것과 같다. pandas처럼 `&`, `|`, `~`를 써도 되고, 이때는 괄호가 필요하다.

:::compare
```python title="pandas"
pdf[
    (pdf["origin"] == "JFK")
    & (pdf["dep_delay"] > 120)
].shape
```
```text
(3048, 19)
```
```python title="polars"
df.filter(
    pl.col("origin") == "JFK",
    pl.col("dep_delay") > 120,
).shape
```
```text
(3048, 19)
```
:::

등호 조건만 있으면 키워드 인자로 더 짧게 쓸 수 있다.

```python
df.filter(carrier="UA", origin="EWR").height
```
```text
46087
```

| 조건 | pandas | polars |
|---|---|---|
| 목록 안 | `s.isin([...])` | `pl.col(c).is_in([...])` |
| 범위 | `s.between(a, b)` | `pl.col(c).is_between(a, b)` |
| 결측 | `s.isna()`, `s.notna()` | `pl.col(c).is_null()`, `is_not_null()` |
| 부정 | `~(조건)` | `~(조건)`, `.not_()` |
| 문자열 포함 | `s.str.contains(...)` | `pl.col(c).str.contains(...)` |
| 문자열 식 | `pdf.query("dep_delay > 60")` | `df.sql("SELECT * FROM self WHERE dep_delay > 60")` (7편) |

:::compare
```python title="pandas"
pdf[
    pdf["dest"].isin(["LAX", "SFO"])
    & pdf["month"].between(6, 8)
].shape
```
```text
(8132, 19)
```
```python title="polars"
df.filter(
    pl.col("dest").is_in(["LAX", "SFO"]),
    pl.col("month").is_between(6, 8),
).shape
```
```text
(8132, 19)
```
:::

### 4.2 결측이 있는 조건

`null`과 비교한 결과는 `null`이고, `filter`는 `null`인 행을 버린다. pandas에서 `NaN > 120`이 `False`가 되어 빠지는 것과 결과는 같다. 다만 부정할 때 차이가 난다. pandas의 `~(NaN > 120)`은 `True`라서 결측 행이 들어오고, polars의 `~(null > 120)`은 여전히 `null`이라 빠진다.

:::compare
```python title="pandas"
(~(pdf["dep_delay"] > 120)).sum()
```
```text
np.int64(327053)
```
```python title="polars"
df.filter(~(pl.col("dep_delay") > 120)).height
```
```text
318798
```
:::

차이 8,255는 `dep_delay`가 결측인 행(결항편) 수다. 결측 행도 넣으려면 조건에 `| pl.col("dep_delay").is_null()`을 더한다.

### 4.3 위치로 고르기

| 하는 일 | pandas | polars |
|---|---|---|
| 앞·뒤 n행 | `head(n)`, `tail(n)` | `head(n)`, `tail(n)` |
| 구간 | `iloc[10:20]` | `slice(10, 10)`, `df[10:20]` |
| n행마다 | `iloc[::10]` | `gather_every(10)` |
| 특정 위치들 | `iloc[[0, 5, 9]]` | `df[[0, 5, 9]]` |
| 무작위 | `sample(n, random_state=)` | `sample(n, seed=)` |

## 5. 조건에 따라 값 정하기

### 5.1 when-then-otherwise

pandas에서는 `np.where`나 `np.select`를 쓰던 일이다. polars는 `pl.when(조건).then(값)`을 이어 붙이고 `otherwise`로 끝낸다. 위에서부터 처음 맞는 조건의 값을 쓴다.

:::compare
```python title="pandas"
import numpy as np

pdf["status"] = np.select(
    [pdf["dep_delay"].isna(),
     pdf["dep_delay"] > 60,
     pdf["dep_delay"] > 0],
    ["cancelled", "late", "delayed"],
    default="on_time",
)
pdf["status"].value_counts()
```
```text
status
on_time      200089
delayed      101851
late          26581
cancelled      8255
Name: count, dtype: int64
```
```python title="polars"
df = df.with_columns(
    status=pl.when(pl.col("dep_delay").is_null()).then(pl.lit("cancelled"))
    .when(pl.col("dep_delay") > 60).then(pl.lit("late"))
    .when(pl.col("dep_delay") > 0).then(pl.lit("delayed"))
    .otherwise(pl.lit("on_time"))
)
df["status"].value_counts(sort=True)
```
```text
shape: (4, 2)
┌───────────┬────────┐
│ status    ┆ count  │
│ ---       ┆ ---    │
│ str       ┆ u32    │
╞═══════════╪════════╡
│ on_time   ┆ 200089 │
│ delayed   ┆ 101851 │
│ late      ┆ 26581  │
│ cancelled ┆ 8255   │
└───────────┴────────┘
```
:::

`otherwise`를 빼면 어느 조건에도 맞지 않는 행은 `null`이 된다. `then`에 문자열을 그냥 쓰면 열 이름으로 읽으므로 `pl.lit`가 필요하다.

### 5.2 값 바꾸기: replace

pandas의 `map(dict)`와 `replace(dict)`에 해당한다. polars `replace`는 사전에 없는 값을 그대로 두고, `replace_strict`는 사전에 없는 값이 있으면 오류를 낸다(`default=`를 주면 그 값으로 채운다). `replace_strict`는 자료형을 바꿀 수 있다.

:::compare
```python title="pandas"
names = {"UA": "United", "AA": "American", "DL": "Delta"}
pdf["carrier"].map(names).fillna("Other").value_counts()
```
```text
carrier
Other       197272
United       58665
Delta        48110
American     32729
Name: count, dtype: int64
```
```python title="polars"
names = {"UA": "United", "AA": "American", "DL": "Delta"}
df.select(
    pl.col("carrier").replace_strict(names, default="Other")
)["carrier"].value_counts(sort=True)
```
```text
shape: (4, 2)
┌──────────┬────────┐
│ carrier  ┆ count  │
│ ---      ┆ ---    │
│ str      ┆ u32    │
╞══════════╪════════╡
│ Other    ┆ 197272 │
│ United   ┆ 58665  │
│ Delta    ┆ 48110  │
│ American ┆ 32729  │
└──────────┴────────┘
```
:::

## 6. 정렬, 순위, 중복 제거

:::compare
```python title="pandas"
pdf.sort_values(
    ["month", "dep_delay"], ascending=[True, False]
)[["month", "carrier", "dep_delay"]].head(3)
```
```text
      month carrier  dep_delay
7072      1      HA     1301.0
8239      1      MQ     1126.0
151       1      MQ      853.0
```
```python title="polars"
df.sort(
    "month", "dep_delay", descending=[False, True], nulls_last=True
).select("month", "carrier", "dep_delay").head(3)
```
```text
shape: (3, 3)
┌───────┬─────────┬───────────┐
│ month ┆ carrier ┆ dep_delay │
│ ---   ┆ ---     ┆ ---       │
│ i64   ┆ str     ┆ f64       │
╞═══════╪═════════╪═══════════╡
│ 1     ┆ HA      ┆ 1301.0    │
│ 1     ┆ MQ      ┆ 1126.0    │
│ 1     ┆ MQ      ┆ 853.0     │
└───────┴─────────┴───────────┘
```
:::

pandas는 결측을 기본으로 맨 뒤에 둔다. polars는 기본이 맨 앞이라 내림차순 정렬에서 `null`이 위로 올라온다. `nulls_last=True`를 붙이는 습관을 들이자.

상위 n개만 필요하면 전체를 정렬할 필요 없이 `top_k`, `bottom_k`를 쓴다. pandas의 `nlargest`, `nsmallest`다.

:::compare
```python title="pandas"
pdf.nlargest(3, "dep_delay")[["carrier", "dep_delay"]]
```
```text
       carrier  dep_delay
7072        HA     1301.0
235778      MQ     1137.0
8239        MQ     1126.0
```
```python title="polars"
df.top_k(3, by="dep_delay").select("carrier", "dep_delay")
```
```text
shape: (3, 2)
┌─────────┬───────────┐
│ carrier ┆ dep_delay │
│ ---     ┆ ---       │
│ str     ┆ f64       │
╞═════════╪═══════════╡
│ HA      ┆ 1301.0    │
│ MQ      ┆ 1137.0    │
│ MQ      ┆ 1126.0    │
└─────────┴───────────┘
```
:::

중복 제거는 `unique`다. pandas의 `drop_duplicates`와 달리 **기본으로 순서를 지키지 않는다**(병렬로 처리하기 때문이다). 순서가 필요하면 `maintain_order=True`를 준다. `keep`은 `"first"`, `"last"`, `"any"`(기본), `"none"`이다.

:::compare
```python title="pandas"
pdf.drop_duplicates(["origin", "dest"])[["origin", "dest"]].head(3)
```
```text
  origin dest
0    EWR  IAH
1    LGA  IAH
2    JFK  MIA
```
```python title="polars"
df.unique(["origin", "dest"], keep="first", maintain_order=True).select("origin", "dest").head(3)
```
```text
shape: (3, 2)
┌────────┬──────┐
│ origin ┆ dest │
│ ---    ┆ ---  │
│ str    ┆ str  │
╞════════╪══════╡
│ EWR    ┆ IAH  │
│ LGA    ┆ IAH  │
│ JFK    ┆ MIA  │
└────────┴──────┘
```
:::

| 하는 일 | pandas | polars |
|---|---|---|
| 중복 여부 | `duplicated()` | `is_duplicated()` |
| 처음 나온 값 | `~duplicated()` | `is_first_distinct()` |
| 고유값 | `s.unique()` | `pl.col(c).unique()` |
| 고유값 수 | `s.nunique()` | `pl.col(c).n_unique()` |
| 순위 | `s.rank(method="min")` | `pl.col(c).rank("min")` |

## 7. 결측 처리

| 하는 일 | pandas | polars |
|---|---|---|
| 결측 여부 | `isna()` | `is_null()` |
| 값으로 채우기 | `fillna(0)` | `fill_null(0)` |
| 앞 값으로 | `ffill()` | `fill_null(strategy="forward")`, `forward_fill()` |
| 뒤 값으로 | `bfill()` | `fill_null(strategy="backward")`, `backward_fill()` |
| 평균으로 | `fillna(s.mean())` | `fill_null(strategy="mean")` 또는 `fill_null(pl.col(c).mean())` |
| 보간 | `interpolate()` | `interpolate()` |
| 결측 행 버리기 | `dropna(subset=[...])` | `drop_nulls(subset=[...])` |
| NaN 처리 | (결측과 같다) | `fill_nan(...)`, `is_nan()` |
| 첫 번째 결측 아닌 값 | `combine_first` | `pl.coalesce(a, b, ...)` |

:::compare
```python title="pandas"
pdf.assign(
    dep_delay=pdf["dep_delay"].fillna(0),
    air_time=pdf["air_time"].fillna(pdf["air_time"].median()),
)[["dep_delay", "air_time"]].isna().sum()
```
```text
dep_delay    0
air_time     0
dtype: int64
```
```python title="polars"
df.with_columns(
    pl.col("dep_delay").fill_null(0),
    pl.col("air_time").fill_null(pl.col("air_time").median()),
).select("dep_delay", "air_time").null_count()
```
```text
shape: (1, 2)
┌───────────┬──────────┐
│ dep_delay ┆ air_time │
│ ---       ┆ ---      │
│ u32       ┆ u32      │
╞═══════════╪══════════╡
│ 0         ┆ 0        │
└───────────┴──────────┘
```
:::

`fill_null` 안에 다른 표현식(`pl.col("air_time").median()`)을 넣을 수 있다는 점을 눈여겨보자. 표현식은 이렇게 조립된다.

`pl.coalesce`는 여러 열 중 처음으로 결측이 아닌 값을 고른다. 실제 출발 시각이 없으면 예정 시각을 쓰는 식이다.

```python
df.select(
    "dep_time", "sched_dep_time",
    dep_or_sched=pl.coalesce("dep_time", "sched_dep_time"),
).filter(pl.col("dep_time").is_null()).head(3)
```
```text
shape: (3, 3)
┌──────────┬────────────────┬──────────────┐
│ dep_time ┆ sched_dep_time ┆ dep_or_sched │
│ ---      ┆ ---            ┆ ---          │
│ f64      ┆ i64            ┆ f64          │
╞══════════╪════════════════╪══════════════╡
│ null     ┆ 1630           ┆ 1630.0       │
│ null     ┆ 1935           ┆ 1935.0       │
│ null     ┆ 1500           ┆ 1500.0       │
└──────────┴────────────────┴──────────────┘
```

## 8. 계산과 형변환

### 8.1 산술, 반올림, 자르기

연산자와 메서드 이름은 거의 같다. `round`, `abs`, `clip`, `log`, `exp`, `sqrt`, `floor`, `ceil`, 그리고 `//`(정수 나눗셈), `%`(나머지)가 있다.

:::compare
```python title="pandas"
pdf.assign(
    dep_hour=pdf["sched_dep_time"] // 100,
    dep_min=pdf["sched_dep_time"] % 100,
    delay_c=pdf["dep_delay"].clip(-10, 60),
)[["dep_hour", "dep_min", "delay_c"]].head(3)
```
```text
   dep_hour  dep_min  delay_c
0         5       15      2.0
1         5       29      4.0
2         5       40      2.0
```
```python title="polars"
df.select(
    dep_hour=pl.col("sched_dep_time") // 100,
    dep_min=pl.col("sched_dep_time") % 100,
    delay_c=pl.col("dep_delay").clip(-10, 60),
).head(3)
```
```text
shape: (3, 3)
┌──────────┬─────────┬─────────┐
│ dep_hour ┆ dep_min ┆ delay_c │
│ ---      ┆ ---     ┆ ---     │
│ i64      ┆ i64     ┆ f64     │
╞══════════╪═════════╪═════════╡
│ 5        ┆ 15      ┆ 2.0     │
│ 5        ┆ 29      ┆ 4.0     │
│ 5        ┆ 40      ┆ 2.0     │
└──────────┴─────────┴─────────┘
```
:::

### 8.2 형변환

:::compare
```python title="pandas"
pdf.astype({"flight": "str", "year": "int16"})[["flight", "year"]].dtypes
```
```text
flight      str
year      int16
dtype: object
```
```python title="polars"
df.cast({"flight": pl.String, "year": pl.Int16}).select("flight", "year").schema
```
```text
Schema({'flight': String, 'year': Int16})
```
:::

열 하나는 `pl.col(c).cast(...)`, 자료형 단위로는 `df.cast({pl.Float64: pl.Float32})`처럼 쓴다. 메모리를 줄일 때 쓸모가 있다. 정수를 줄일 때 값이 범위를 넘으면 오류가 나므로, 범위를 모르면 Series의 `shrink_dtype()`에 맡긴다. 값이 들어가는 가장 작은 자료형을 골라 준다.

```python
{c: df[c].shrink_dtype().dtype for c in ["month", "day", "distance"]}
```
```text
{'month': Int8, 'day': Int8, 'distance': Int16}
```

### 8.3 가로 방향 계산

pandas의 `sum(axis=1)` 같은 행 방향 계산은 `*_horizontal` 함수로 한다.

:::compare
```python title="pandas"
pdf.assign(
    total=pdf[["dep_delay", "arr_delay"]].sum(axis=1),
    worst=pdf[["dep_delay", "arr_delay"]].max(axis=1),
)[["total", "worst"]].head(3)
```
```text
   total  worst
0   13.0   11.0
1   24.0   20.0
2   35.0   33.0
```
```python title="polars"
df.select(
    total=pl.sum_horizontal("dep_delay", "arr_delay"),
    worst=pl.max_horizontal("dep_delay", "arr_delay"),
).head(3)
```
```text
shape: (3, 2)
┌───────┬───────┐
│ total ┆ worst │
│ ---   ┆ ---   │
│ f64   ┆ f64   │
╞═══════╪═══════╡
│ 13.0  ┆ 11.0  │
│ 24.0  ┆ 20.0  │
│ 35.0  ┆ 33.0  │
└───────┴───────┘
```
:::

`pl.min_horizontal`, `pl.mean_horizontal`, `pl.any_horizontal`, `pl.all_horizontal`도 있다. 문자열을 이어 붙이는 것은 `pl.concat_str`, `pl.format`이다.

:::compare
```python title="pandas"
(pdf["carrier"] + "-" + pdf["flight"].astype(str)).head(3).tolist()
```
```text
['UA-1545', 'UA-1714', 'AA-1141']
```
```python title="polars"
df.select(
    pl.concat_str("carrier", "flight", separator="-")
).to_series().head(3).to_list()
```
```text
['UA-1545', 'UA-1714', 'AA-1141']
```
:::

## 9. 체이닝으로 쓰기

pandas에서도 메서드 체이닝을 쓸 수 있지만 `assign(... lambda d: ...)`가 번거롭다. polars는 모든 연산이 표현식과 메서드라 체이닝이 자연스럽다. 괄호로 감싸 한 줄에 한 단계씩 쓴다.

:::compare
```python title="pandas"
(
    pdf[pdf["dep_delay"].notna()]
    .assign(late=lambda d: d["arr_delay"] > 15)
    .loc[lambda d: d["distance"] > 1000,
         ["carrier", "late"]]
    .groupby("carrier")["late"].mean()
    .sort_values(ascending=False)
    .head(3)
)
```
```text
carrier
F9    0.372434
EV    0.320701
WN    0.274458
Name: late, dtype: float64
```
```python title="polars"
(
    df.filter(pl.col("dep_delay").is_not_null())
    .with_columns(late=pl.col("arr_delay") > 15)
    .filter(pl.col("distance") > 1000)
    .group_by("carrier")
    .agg(pl.col("late").mean())
    .sort("late", descending=True)
    .head(3)
)
```
```text
shape: (3, 2)
┌─────────┬──────────┐
│ carrier ┆ late     │
│ ---     ┆ ---      │
│ str     ┆ f64      │
╞═════════╪══════════╡
│ F9      ┆ 0.372981 │
│ EV      ┆ 0.323479 │
│ WN      ┆ 0.275697 │
└─────────┴──────────┘
```
:::

pandas 쪽은 `arr_delay`가 결측인 행의 `late`를 `False`로 보고 평균을 낸다. polars는 `null`로 두고 평균에서 빼서 값이 조금 다르다. 결측의 뜻이 달라서 생기는 차이다.

함수로 묶은 단계는 `pipe`로 끼워 넣는다. pandas와 같다.

```python
def only_long(d: pl.DataFrame, km: int) -> pl.DataFrame:
    return d.filter(pl.col("distance") * 1.609 > km)

df.pipe(only_long, km=4000).select("origin", "dest", "distance").unique().sort("dest")
```
```text
shape: (8, 3)
┌────────┬──────┬──────────┐
│ origin ┆ dest ┆ distance │
│ ---    ┆ ---  ┆ ---      │
│ str    ┆ str  ┆ i64      │
╞════════╪══════╪══════════╡
│ EWR    ┆ ANC  ┆ 3370     │
│ EWR    ┆ HNL  ┆ 4963     │
│ JFK    ┆ HNL  ┆ 4983     │
│ JFK    ┆ OAK  ┆ 2576     │
│ JFK    ┆ SFO  ┆ 2586     │
│ EWR    ┆ SFO  ┆ 2565     │
│ JFK    ┆ SJC  ┆ 2569     │
│ JFK    ┆ SMF  ┆ 2521     │
└────────┴──────┴──────────┘
```

## 정리

- 표현식(`pl.col(...)...`)은 계산 방법이고, 컨텍스트(`select`, `with_columns`, `filter`, `group_by`)에 넣어야 실행된다. 한 컨텍스트 안의 표현식은 병렬로 동시에 계산되므로, 같은 호출에서 만든 열은 쓸 수 없다.
- 열 고르기는 `select`. 이름, 정규식, 자료형, 셀렉터(`cs.numeric() - cs.by_name(...)`)를 쓴다. 여러 열 결과의 이름은 `name.suffix`로 붙인다.
- 열 만들기는 `with_columns`(=`assign`). 상수는 `pl.lit`. 원본은 바뀌지 않으므로 결과를 다시 대입한다.
- 행 고르기는 `filter`. 조건은 쉼표로 나열하면 AND다. `null` 비교는 `null`이라 부정해도 결측 행은 빠진다.
- `np.select`는 `pl.when().then().otherwise()`, `map(dict)`는 `replace_strict`, `nlargest`는 `top_k`, `drop_duplicates`는 `unique(maintain_order=True)`, `fillna`는 `fill_null`, `sum(axis=1)`은 `pl.sum_horizontal`.
- 정렬은 `null`이 기본으로 앞에 온다. `nulls_last=True`를 붙인다.

## 참고자료

- [Polars 사용자 가이드: Expressions and contexts](https://docs.pola.rs/user-guide/concepts/expressions-and-contexts/)
- [Polars 사용자 가이드: Column selections](https://docs.pola.rs/user-guide/expressions/expression-expansion/)
- [Polars 사용자 가이드: Missing data](https://docs.pola.rs/user-guide/expressions/missing-data/)
- [Polars API 문서: Selectors](https://docs.pola.rs/api/python/stable/reference/selectors.html)
