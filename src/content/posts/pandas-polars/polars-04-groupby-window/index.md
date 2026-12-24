---
title: 'polars 집계와 윈도우: group_by, over, 누적·이동 계산, 시간 기반 집계'
published: 2026-12-06
draft: false
description: 'pandas의 groupby, transform, rolling, resample에 해당하는 polars의 group_by-agg, over, rolling_*, group_by_dynamic을 나란히 비교했다. 그룹 안 조건부 집계, 그룹별 정렬 후 첫 값, 그룹 내 순위와 비율, 누적합, 이동평균, 주 단위 집계를 다룬다.'
series: 'pandas에서 polars로'
seriesOrder: 4
tags: ['데이터 전처리', 'Python']
---

집계는 polars의 표현식 방식이 가장 빛나는 곳이다. pandas에서 `apply`나 `lambda`로 돌아가야 했던 "그룹 안에서 조건을 걸고 집계", "그룹별로 정렬해서 첫 값", "그룹 평균과의 차이" 같은 일을 polars는 표현식 하나로 쓰고, 병렬로 빠르게 계산한다. pandas 쪽은 `pdf`, polars 쪽은 `df`다.

```python
import pandas as pd
import polars as pl

pdf = pd.read_csv("flights.csv", parse_dates=["time_hour"])
df = pl.read_csv("flights.csv", try_parse_dates=True)
```

## 1. group_by와 agg

### 1.1 기본형

pandas의 `groupby(...).agg(...)`가 polars에서는 `group_by(...).agg(...)`다. `agg` 안에는 표현식을 넣는다. 결과에서 그룹 키는 인덱스가 아니라 **보통 열**로 남는다.

:::compare
```python title="pandas"
(pdf.groupby("carrier")
    .agg(n=("flight", "size"),
         dep=("dep_delay", "mean"),
         arr=("arr_delay", "median"))
    .reset_index()
    .sort_values("n", ascending=False)
    .head(4))
```
```text
   carrier      n        dep  arr
11      UA  58665  12.106073 -6.0
3       B6  54635  13.022522 -3.0
5       EV  54173  19.955390 -1.0
4       DL  48110   9.264505 -8.0
```
```python title="polars"
(df.group_by("carrier")
   .agg(n=pl.len(),
        dep=pl.col("dep_delay").mean(),
        arr=pl.col("arr_delay").median())
   .sort("n", descending=True)
   .head(4))
```
```text
shape: (4, 4)
┌─────────┬───────┬───────────┬──────┐
│ carrier ┆ n     ┆ dep       ┆ arr  │
│ ---     ┆ ---   ┆ ---       ┆ ---  │
│ str     ┆ u32   ┆ f64       ┆ f64  │
╞═════════╪═══════╪═══════════╪══════╡
│ UA      ┆ 58665 ┆ 12.106073 ┆ -6.0 │
│ B6      ┆ 54635 ┆ 13.022522 ┆ -3.0 │
│ EV      ┆ 54173 ┆ 19.95539  ┆ -1.0 │
│ DL      ┆ 48110 ┆ 9.264505  ┆ -8.0 │
└─────────┴───────┴───────────┴──────┘
```
:::

행 수는 `pl.len()`이다. `pl.col(c).count()`는 **결측을 뺀** 개수다. pandas의 `size`와 `count` 구분과 같다.

### 1.2 결과 순서

**polars `group_by`의 결과 순서는 실행할 때마다 달라질 수 있다.** 그룹을 병렬로 처리하기 때문이다. pandas는 키를 정렬해서 돌려준다. 순서가 필요하면 뒤에 `sort`를 붙이거나, 처음 나온 순서를 지키려면 `maintain_order=True`를 준다.

```python
df.group_by("origin", maintain_order=True).len()
```
```text
shape: (3, 2)
┌────────┬────────┐
│ origin ┆ len    │
│ ---    ┆ ---    │
│ str    ┆ u32    │
╞════════╪════════╡
│ EWR    ┆ 120835 │
│ LGA    ┆ 104662 │
│ JFK    ┆ 111279 │
└────────┴────────┘
```

그룹 수와 행 수만 필요할 때는 `group_by(...).len()`이 가장 짧다. pandas의 `size()`, `value_counts()`에 해당한다.

### 1.3 여러 열, 여러 함수

같은 함수를 여러 열에 적용하면 이름이 겹치므로 `name.suffix`로 구분한다. 셀렉터도 쓸 수 있다.

:::compare
```python title="pandas"
out = (pdf.groupby("origin")[["dep_delay", "arr_delay"]]
          .agg(["mean", "max"]))
out.columns = ["_".join(c) for c in out.columns]
out.reset_index()
```
```text
  origin  dep_delay_mean  dep_delay_max  arr_delay_mean  \
0    EWR       15.107954         1126.0        9.107055   
1    JFK       12.112159         1301.0        5.551481   
2    LGA       10.346876          911.0        5.783488   

   arr_delay_max  
0         1109.0  
1         1272.0  
2          915.0  
```
```python title="polars"
d = pl.col("dep_delay", "arr_delay")
(df.group_by("origin")
   .agg(d.mean().name.suffix("_mean"),
        d.max().name.suffix("_max"))
   .sort("origin"))
```
```text
shape: (3, 5)
┌────────┬─────────────┬─────────────┬────────────┬────────────┐
│ origin ┆ dep_delay_m ┆ arr_delay_m ┆ dep_delay_ ┆ arr_delay_ │
│ ---    ┆ ean         ┆ ean         ┆ max        ┆ max        │
│ str    ┆ ---         ┆ ---         ┆ ---        ┆ ---        │
│        ┆ f64         ┆ f64         ┆ f64        ┆ f64        │
╞════════╪═════════════╪═════════════╪════════════╪════════════╡
│ EWR    ┆ 15.107954   ┆ 9.107055    ┆ 1126.0     ┆ 1109.0     │
│ JFK    ┆ 12.112159   ┆ 5.551481    ┆ 1301.0     ┆ 1272.0     │
│ LGA    ┆ 10.346876   ┆ 5.783488    ┆ 911.0      ┆ 915.0      │
└────────┴─────────────┴─────────────┴────────────┴────────────┘
```
:::

pandas는 열 이름이 두 층(`MultiIndex`)으로 나와서 펴 주는 줄이 필요했다. polars는 처음부터 한 층이다.

| 집계 | pandas | polars |
|---|---|---|
| 행 수 | `size` | `pl.len()` |
| 결측 뺀 개수 | `count` | `count()` |
| 합, 평균, 중앙값 | `sum`, `mean`, `median` | `sum()`, `mean()`, `median()` |
| 표준편차, 분산 | `std`, `var` (ddof=1) | `std()`, `var()` (ddof=1) |
| 분위수 | `quantile(q)` | `quantile(q, "linear")` (기본은 `"nearest"`) |
| 처음, 마지막 | `first`, `last` | `first()`, `last()` |
| 고유값 수 | `nunique` | `n_unique()` |
| 목록으로 | `agg(list)` | `pl.col(c)` (그대로 두면 리스트) |
| 최댓값 위치의 값 | `idxmax` 후 `loc` | `pl.col(a).sort_by(b).last()`, `get(arg_max())` |

### 1.4 그룹 키에 표현식

그룹 키로 계산 결과를 바로 쓸 수 있다. pandas에서는 열을 먼저 만들거나 Series를 넘겨야 한다.

:::compare
```python title="pandas"
(pdf.groupby(pdf["time_hour"].dt.month.rename("m"))
    .size().head(3))
```
```text
m
1    26953
2    24936
3    28886
dtype: int64
```
```python title="polars"
(df.group_by(m=pl.col("time_hour").dt.month())
   .len().sort("m").head(3))
```
```text
shape: (3, 2)
┌─────┬───────┐
│ m   ┆ len   │
│ --- ┆ ---   │
│ i8  ┆ u32   │
╞═════╪═══════╡
│ 1   ┆ 26953 │
│ 2   ┆ 24936 │
│ 3   ┆ 28886 │
└─────┴───────┘
```
:::

## 2. 그룹 안에서 조건 걸기

pandas에서 가장 번거로운 일 중 하나가 "그룹별로, 어떤 조건을 만족하는 행만으로 집계"하는 것이다. 미리 조건 열을 만들거나 `apply`를 써야 한다. polars는 `agg` 안에서 `filter`를 쓴다.

항공사별로 (1) 1시간 넘게 늦은 편수, (2) 늦은 편만의 평균 지연, (3) JFK 출발 비율을 구해 보자.

:::compare
```python title="pandas"
def summary(g):
    late = g["dep_delay"] > 0
    return pd.Series({
        "n_late60": (g["dep_delay"] > 60).sum(),
        "late_mean": g.loc[late, "dep_delay"].mean(),
        "jfk_share": (g["origin"] == "JFK").mean(),
    })

(pdf.groupby("carrier")[["dep_delay", "origin"]]
    .apply(summary).reset_index().head(4))
```
```text
  carrier  n_late60  late_mean  jfk_share
0      9E    1966.0  48.920006   0.793662
1      AA    2003.0  37.169258   0.421125
2      AS      39.0  31.340708   0.000000
3      B6    4571.0  39.794218   0.770129
```
```python title="polars"
dep = pl.col("dep_delay")
(df.group_by("carrier")
   .agg(n_late60=(dep > 60).sum(),
        late_mean=dep.filter(dep > 0).mean(),
        jfk_share=(pl.col("origin") == "JFK").mean())
   .sort("carrier")
   .head(4))
```
```text
shape: (4, 4)
┌─────────┬──────────┬───────────┬───────────┐
│ carrier ┆ n_late60 ┆ late_mean ┆ jfk_share │
│ ---     ┆ ---      ┆ ---       ┆ ---       │
│ str     ┆ u32      ┆ f64       ┆ f64       │
╞═════════╪══════════╪═══════════╪═══════════╡
│ 9E      ┆ 1966     ┆ 48.920006 ┆ 0.793662  │
│ AA      ┆ 2003     ┆ 37.169258 ┆ 0.421125  │
│ AS      ┆ 39       ┆ 31.340708 ┆ 0.0       │
│ B6      ┆ 4571     ┆ 39.794218 ┆ 0.770129  │
└─────────┴──────────┴───────────┴───────────┘
```
:::

pandas 쪽은 `apply`가 결과를 Series로 묶으면서 정수였던 `n_late60`이 실수가 됐다. 또 `apply`는 그룹마다 파이썬 함수를 부르므로 그룹이 많아지면 느리다. polars 쪽은 모든 계산이 Rust 안에서 병렬로 돈다. 논리값의 합은 개수, 평균은 비율이라는 점을 자주 쓴다.

### 2.1 정렬 기준으로 고르기: sort_by, top_k_by

"항공사별로 가장 많이 늦은 편의 목적지"처럼 다른 열 기준으로 정렬해서 고르는 일도 `agg` 안에서 끝난다.

:::compare
```python title="pandas"
idx = pdf.groupby("carrier")["dep_delay"].idxmax()
pdf.loc[idx, ["carrier", "dest", "dep_delay"]].head(3)
```
```text
       carrier dest  dep_delay
124588      9E  CLT      747.0
327043      AA  SFO     1014.0
214657      AS  SEA      225.0
```
```python title="polars"
(df.group_by("carrier")
   .agg(pl.col("dest", "dep_delay").sort_by("dep_delay").last())
   .sort("carrier").head(3))
```
```text
shape: (3, 3)
┌─────────┬──────┬───────────┐
│ carrier ┆ dest ┆ dep_delay │
│ ---     ┆ ---  ┆ ---       │
│ str     ┆ str  ┆ f64       │
╞═════════╪══════╪═══════════╡
│ 9E      ┆ CLT  ┆ 747.0     │
│ AA      ┆ SFO  ┆ 1014.0    │
│ AS      ┆ SEA  ┆ 225.0     │
└─────────┴──────┴───────────┘
```
:::

상위 k개를 리스트로 받으려면 `top_k_by`를 쓴다.

```python
(df.group_by("carrier")
   .agg(worst=pl.col("dest").top_k_by("dep_delay", k=3))
   .sort("carrier").head(3))
```
```text
shape: (3, 2)
┌─────────┬───────────────────────┐
│ carrier ┆ worst                 │
│ ---     ┆ ---                   │
│ str     ┆ list[str]             │
╞═════════╪═══════════════════════╡
│ 9E      ┆ ["CLT", "MSP", "BUF"] │
│ AA      ┆ ["SFO", "MIA", "LAS"] │
│ AS      ┆ ["SEA", "SEA", "SEA"] │
└─────────┴───────────────────────┘
```

## 3. 윈도우 함수: over

pandas의 `groupby(...).transform(...)`은 그룹별로 계산한 값을 **원래 행 수 그대로** 돌려준다. polars에서는 아무 표현식 뒤에 `.over(그룹)`을 붙인다. SQL의 `OVER (PARTITION BY ...)`와 같은 개념이다.

![4행짜리 표에 group_by와 agg를 쓰면 그룹마다 한 행으로 줄고, over를 쓰면 4행이 그대로 남고 그룹 평균 열이 붙는다](./figures/fig-pl-agg-over.svg)

### 3.1 그룹 평균과의 차이, 그룹 내 비율

:::compare
```python title="pandas"
g = pdf.groupby("carrier")["dep_delay"]
pdf.assign(
    carrier_mean=g.transform("mean"),
    diff=pdf["dep_delay"] - g.transform("mean"),
    share=pdf["distance"]
        / pdf.groupby("carrier")["distance"].transform("sum"),
)[["carrier", "dep_delay", "carrier_mean", "diff"]].head(3)
```
```text
  carrier  dep_delay  carrier_mean       diff
0      UA        2.0     12.106073 -10.106073
1      UA        4.0     12.106073  -8.106073
2      AA        2.0      8.586016  -6.586016
```
```python title="polars"
dep = pl.col("dep_delay")
df.with_columns(
    carrier_mean=dep.mean().over("carrier"),
    diff=dep - dep.mean().over("carrier"),
    share=pl.col("distance")
        / pl.col("distance").sum().over("carrier"),
).select("carrier", "dep_delay", "carrier_mean", "diff").head(3)
```
```text
shape: (3, 4)
┌─────────┬───────────┬──────────────┬────────────┐
│ carrier ┆ dep_delay ┆ carrier_mean ┆ diff       │
│ ---     ┆ ---       ┆ ---          ┆ ---        │
│ str     ┆ f64       ┆ f64          ┆ f64        │
╞═════════╪═══════════╪══════════════╪════════════╡
│ UA      ┆ 2.0       ┆ 12.106073    ┆ -10.106073 │
│ UA      ┆ 4.0       ┆ 12.106073    ┆ -8.106073  │
│ AA      ┆ 2.0       ┆ 8.586016     ┆ -6.586016  │
└─────────┴───────────┴──────────────┴────────────┘
```
:::

`over`는 표현식 어디에나 붙는다. 위의 `diff`처럼 한 표현식 안에서 행 값과 그룹 값을 섞어 쓰는 것이 자연스럽다.

### 3.2 그룹 내 순위와 필터

그룹 안에서 순위를 매기고, 그 순위로 거르는 것도 `filter` 안에서 바로 된다. 항공사별로 가장 많이 늦은 두 편을 고르자.

:::compare
```python title="pandas"
r = pdf.groupby("carrier")["dep_delay"].rank(
    method="first", ascending=False)
(pdf[r <= 2]
    .sort_values(["carrier", "dep_delay"],
                 ascending=[True, False])
    [["carrier", "flight", "dep_delay"]].head(4))
```
```text
       carrier  flight  dep_delay
124588      9E    3798      747.0
272695      9E    3538      430.0
327043      AA     177     1014.0
87238       AA     172      896.0
```
```python title="polars"
dep = pl.col("dep_delay")
(df.filter(
    dep.rank("ordinal", descending=True).over("carrier") <= 2)
   .sort("carrier", "dep_delay", descending=[False, True])
   .select("carrier", "flight", "dep_delay").head(4))
```
```text
shape: (4, 3)
┌─────────┬────────┬───────────┐
│ carrier ┆ flight ┆ dep_delay │
│ ---     ┆ ---    ┆ ---       │
│ str     ┆ i64    ┆ f64       │
╞═════════╪════════╪═══════════╡
│ 9E      ┆ 3798   ┆ 747.0     │
│ 9E      ┆ 3538   ┆ 430.0     │
│ AA      ┆ 177    ┆ 1014.0    │
│ AA      ┆ 172    ┆ 896.0     │
└─────────┴────────┴───────────┘
```
:::

### 3.3 순서가 있는 윈도우: order_by

누적합처럼 순서가 중요한 계산은 `over(..., order_by=...)`로 그룹 안의 순서를 정한다. pandas에서는 먼저 정렬하고 `groupby().cumsum()`을 한다.

:::compare
```python title="pandas"
p = pdf.sort_values("time_hour")
p["cum_late"] = (p["dep_delay"] > 60).groupby(
    p["carrier"]).cumsum()
p[p["carrier"] == "HA"][["time_hour", "cum_late"]].tail(3)
```
```text
                       time_hour  cum_late
108868 2013-12-29 14:00:00+00:00        10
109803 2013-12-30 14:00:00+00:00        10
110736 2013-12-31 14:00:00+00:00        10
```
```python title="polars"
(df.with_columns(
    cum_late=(pl.col("dep_delay") > 60).cum_sum()
        .over("carrier", order_by="time_hour"))
   .filter(carrier="HA")
   .sort("time_hour")
   .select("time_hour", "cum_late").tail(3))
```
```text
shape: (3, 2)
┌─────────────────────────┬──────────┐
│ time_hour               ┆ cum_late │
│ ---                     ┆ ---      │
│ datetime[μs, UTC]       ┆ u32      │
╞═════════════════════════╪══════════╡
│ 2013-12-29 14:00:00 UTC ┆ 10       │
│ 2013-12-30 14:00:00 UTC ┆ 10       │
│ 2013-12-31 14:00:00 UTC ┆ 10       │
└─────────────────────────┴──────────┘
```
:::

polars 쪽은 원래 행 순서를 바꾸지 않고 그룹 안에서만 시간순으로 계산한다.

## 4. 행 사이 계산: shift, diff, cum, rank

그룹 없이 쓰면 열 전체에, `over`를 붙이면 그룹마다 계산한다.

| 하는 일 | pandas | polars |
|---|---|---|
| 이전·다음 값 | `shift(1)`, `shift(-1)` | `shift(1)`, `shift(-1)` |
| 차분 | `diff()` | `diff()` |
| 변화율 | `pct_change()` | `pct_change()` |
| 누적 | `cumsum()`, `cummax()`, `cumcount()` | `cum_sum()`, `cum_max()`, `cum_count()` |
| 순위 | `rank(method=)` | `rank(method)`: `average`, `min`, `max`, `dense`, `ordinal` |
| 그룹 내 번호 | `groupby().cumcount()` | `pl.int_range(pl.len()).over(g)` |
| 지수 가중 평균 | `ewm(span=).mean()` | `ewm_mean(span=)` |

하루 평균 지연을 만들고 전날 대비 변화를 보자.

:::compare
```python title="pandas"
pdaily = (pdf.groupby(pdf["time_hour"].dt.date.rename("date"))
            ["dep_delay"].mean().reset_index())
pdaily["prev"] = pdaily["dep_delay"].shift(1)
pdaily["chg"] = pdaily["dep_delay"].diff()
pdaily.head(3)
```
```text
         date  dep_delay       prev       chg
0  2013-01-01  11.206799        NaN       NaN
1  2013-01-02  13.369164  11.206799  2.162365
2  2013-01-03  10.981257  13.369164 -2.387907
```
```python title="polars"
daily = (df.group_by(date=pl.col("time_hour").dt.date())
           .agg(pl.col("dep_delay").mean())
           .sort("date"))
daily = daily.with_columns(
    prev=pl.col("dep_delay").shift(1),
    chg=pl.col("dep_delay").diff(),
)
daily.head(3)
```
```text
shape: (3, 4)
┌────────────┬───────────┬───────────┬───────────┐
│ date       ┆ dep_delay ┆ prev      ┆ chg       │
│ ---        ┆ ---       ┆ ---       ┆ ---       │
│ date       ┆ f64       ┆ f64       ┆ f64       │
╞════════════╪═══════════╪═══════════╪═══════════╡
│ 2013-01-01 ┆ 11.206799 ┆ null      ┆ null      │
│ 2013-01-02 ┆ 13.369164 ┆ 11.206799 ┆ 2.162365  │
│ 2013-01-03 ┆ 10.981257 ┆ 13.369164 ┆ -2.387907 │
└────────────┴───────────┴───────────┴───────────┘
```
:::

## 5. 이동 계산

### 5.1 행 개수 기준: rolling_*

pandas의 `rolling(7).mean()`은 polars의 `rolling_mean(7)`이다. 이동 합, 최대, 표준편차, 분위수(`rolling_sum`, `rolling_max`, `rolling_std`, `rolling_quantile`)도 같은 모양이다. 창이 다 차기 전에는 `null`이다. `min_samples`를 주면 그보다 적어도 계산한다(pandas의 `min_periods`).

:::compare
```python title="pandas"
pdaily["ma7"] = pdaily["dep_delay"].rolling(7).mean()
pdaily["ma7c"] = pdaily["dep_delay"].rolling(
    7, center=True, min_periods=1).mean()
pdaily[["date", "ma7", "ma7c"]].iloc[4:8]
```
```text
         date       ma7      ma7c
4  2013-01-05       NaN  8.100126
5  2013-01-06       NaN  6.460387
6  2013-01-07  9.241221  5.349337
7  2013-01-08  8.100126  4.247008
```
```python title="polars"
d = pl.col("dep_delay")
daily = daily.with_columns(
    ma7=d.rolling_mean(7),
    ma7c=d.rolling_mean(7, center=True, min_samples=1),
)
daily.select("date", "ma7", "ma7c")[4:8]
```
```text
shape: (4, 3)
┌────────────┬──────────┬──────────┐
│ date       ┆ ma7      ┆ ma7c     │
│ ---        ┆ ---      ┆ ---      │
│ date       ┆ f64      ┆ f64      │
╞════════════╪══════════╪══════════╡
│ 2013-01-05 ┆ null     ┆ 8.100126 │
│ 2013-01-06 ┆ null     ┆ 6.460387 │
│ 2013-01-07 ┆ 9.241221 ┆ 5.349337 │
│ 2013-01-08 ┆ 8.100126 ┆ 4.247008 │
└────────────┴──────────┴──────────┘
```
:::

### 5.2 시간 기준: rolling

날짜가 빠진 날이 있으면 "7행"과 "7일"이 다르다. pandas는 시간 인덱스에서 `rolling("7D")`를 쓰고, polars는 DataFrame의 `rolling(index_column, period=)`을 쓴다. 각 행에서 그 시각까지 거슬러 7일 창을 만든다.

:::compare
```python title="pandas"
(pdaily.assign(date=pd.to_datetime(pdaily["date"]))
      .set_index("date")["dep_delay"]
      .rolling("7D").mean()
      .head(3))
```
```text
date
2013-01-01    11.206799
2013-01-02    12.287981
2013-01-03    11.852407
Name: dep_delay, dtype: float64
```
```python title="polars"
(daily.rolling("date", period="7d")
      .agg(r7=pl.col("dep_delay").mean())
      .head(3))
```
```text
shape: (3, 2)
┌────────────┬───────────┐
│ date       ┆ r7        │
│ ---        ┆ ---       │
│ date       ┆ f64       │
╞════════════╪═══════════╡
│ 2013-01-01 ┆ 11.206799 │
│ 2013-01-02 ┆ 12.287981 │
│ 2013-01-03 ┆ 11.852407 │
└────────────┴───────────┘
```
:::

`rolling(...)`에도 `group_by=`를 주면 그룹마다 시간 창을 만든다.

## 6. 시간 단위로 묶기: group_by_dynamic

pandas의 `resample("W")`에 해당한다. 시간 열로 정렬된 상태에서 `every`(창 간격), `period`(창 길이), `offset`, `closed`, `label`을 정할 수 있다. `group_by=`로 다른 키와 함께 묶을 수 있다.

:::compare
```python title="pandas"
(pdf.set_index("time_hour")
    .groupby("origin")
    .resample("W-MON", label="left", closed="left")
    .size()
    .head(3))
```
```text
origin  time_hour                
EWR     2012-12-31 00:00:00+00:00    1816
        2013-01-07 00:00:00+00:00    2235
        2013-01-14 00:00:00+00:00    2222
dtype: int64
```
```python title="polars"
(df.sort("time_hour")
   .group_by_dynamic("time_hour", every="1w", group_by="origin")
   .agg(pl.len())
   .head(3))
```
```text
shape: (3, 3)
┌────────┬─────────────────────────┬──────┐
│ origin ┆ time_hour               ┆ len  │
│ ---    ┆ ---                     ┆ ---  │
│ str    ┆ datetime[μs, UTC]       ┆ u32  │
╞════════╪═════════════════════════╪══════╡
│ EWR    ┆ 2012-12-31 00:00:00 UTC ┆ 1816 │
│ EWR    ┆ 2013-01-07 00:00:00 UTC ┆ 2235 │
│ EWR    ┆ 2013-01-14 00:00:00 UTC ┆ 2222 │
└────────┴─────────────────────────┴──────┘
```
:::

polars의 주 창은 월요일에서 시작하고 창의 시작 시각을 이름으로 쓴다. pandas는 `W`가 일요일에 끝나는 주이고 끝 날짜를 이름으로 쓰므로, 같은 결과를 내려면 위처럼 `W-MON`, `label`, `closed`를 맞춰야 한다.

창 길이를 간격보다 길게 잡으면 겹치는 창이 된다. 예를 들어 `every="1d", period="7d"`는 매일 지난 7일을 집계한다. 빠진 시각을 채워 넣는 것은 `upsample`이다(pandas의 `resample().asfreq()`).

```python
(daily.with_columns(pl.col("date").cast(pl.Datetime))
      .filter(pl.col("date").dt.day() != 3)
      .upsample("date", every="1d")
      .select("date", "dep_delay")
      .head(4))
```
```text
shape: (4, 2)
┌─────────────────────┬───────────┐
│ date                ┆ dep_delay │
│ ---                 ┆ ---       │
│ datetime[μs]        ┆ f64       │
╞═════════════════════╪═══════════╡
│ 2013-01-01 00:00:00 ┆ 11.206799 │
│ 2013-01-02 00:00:00 ┆ 13.369164 │
│ 2013-01-03 00:00:00 ┆ null      │
│ 2013-01-04 00:00:00 ┆ 9.527991  │
└─────────────────────┴───────────┘
```

## 7. 피벗 없이 교차 집계

두 키로 집계한 결과를 표로 보고 싶으면 5편의 `pivot`을 쓴다. 간단한 빈도표는 `group_by` 뒤에 `pivot`을 붙이면 된다.

:::compare
```python title="pandas"
pd.crosstab(pdf["carrier"], pdf["origin"]).head(3)
```
```text
origin    EWR    JFK    LGA
carrier                    
9E       1268  14651   2541
AA       3487  13783  15459
AS        714      0      0
```
```python title="polars"
(df.group_by("carrier", "origin").len()
   .pivot("origin", index="carrier", values="len",
          sort_columns=True)
   .sort("carrier").fill_null(0).head(3))
```
```text
shape: (3, 4)
┌─────────┬──────┬───────┬───────┐
│ carrier ┆ EWR  ┆ JFK   ┆ LGA   │
│ ---     ┆ ---  ┆ ---   ┆ ---   │
│ str     ┆ u32  ┆ u32   ┆ u32   │
╞═════════╪══════╪═══════╪═══════╡
│ 9E      ┆ 1268 ┆ 14651 ┆ 2541  │
│ AA      ┆ 3487 ┆ 13783 ┆ 15459 │
│ AS      ┆ 714  ┆ 0     ┆ 0     │
└─────────┴──────┴───────┴───────┘
```
:::

## 정리

- `groupby().agg()`는 `group_by().agg(표현식)`. 키는 열로 남고, 행 수는 `pl.len()`, 결측 뺀 개수는 `count()`.
- **`group_by` 결과 순서는 보장되지 않는다.** `sort`나 `maintain_order=True`를 붙인다.
- 그룹 안 조건부 집계는 `agg(pl.col(a).filter(조건).mean())`, 다른 열 기준 선택은 `sort_by(...).last()`, `top_k_by`. pandas의 `apply`가 필요 없다.
- `transform`은 `.over(그룹)`. 순서가 필요한 윈도우는 `over(g, order_by=...)`.
- `rolling(n)`은 `rolling_mean(n)`, 시간 창은 `df.rolling(시간열, period="7d")`, `resample`은 `group_by_dynamic(시간열, every="1w")`.
- 분위수 기본 방식이 다르다. pandas와 같은 값을 원하면 `quantile(q, "linear")`.

## 참고자료

- [Polars 사용자 가이드: Aggregation](https://docs.pola.rs/user-guide/expressions/aggregation/)
- [Polars 사용자 가이드: Window functions](https://docs.pola.rs/user-guide/expressions/window-functions/)
- [Polars 사용자 가이드: Grouping (time series)](https://docs.pola.rs/user-guide/transformations/time-series/rolling/)
- [pandas 사용자 가이드: Group by](https://pandas.pydata.org/docs/user_guide/groupby.html)
