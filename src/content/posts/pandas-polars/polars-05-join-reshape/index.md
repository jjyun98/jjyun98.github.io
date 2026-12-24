---
title: 'polars 결합과 재구성: join, join_asof, concat, pivot, unpivot'
published: 2026-12-07
draft: false
description: 'pandas의 merge, merge_asof, concat, pivot_table, melt에 해당하는 polars 함수를 나란히 비교했다. 조인 종류(semi, anti, cross 포함), 키 검증과 결측 키, 가장 가까운 시각으로 붙이는 join_asof, 범위 조건 조인, 세로·가로·대각선 결합, 넓은 표와 긴 표 사이의 변환을 다룬다.'
series: 'pandas에서 polars로'
seriesOrder: 5
tags: ['데이터 전처리', 'Python']
---

nycflights13은 표 다섯 개로 나뉘어 있다. 항공편(`flights`)에 기체 정보(`planes`), 항공사 이름(`airlines`), 날씨(`weather`)를 붙이려면 조인이 필요하다. 이 글은 pandas의 `merge`, `concat`, `pivot_table`, `melt`를 polars로 옮긴다. pandas 쪽 DataFrame 이름에는 `p`를 붙인다.

```python
import pandas as pd
import polars as pl

pdf = pd.read_csv("flights.csv", parse_dates=["time_hour"])
pplanes = pd.read_csv("planes.csv")
pairlines = pd.read_csv("airlines.csv")
pweather = pd.read_csv("weather.csv", parse_dates=["time_hour"])

df = pl.read_csv("flights.csv", try_parse_dates=True)
planes = pl.read_csv("planes.csv")
airlines = pl.read_csv("airlines.csv")
weather = pl.read_csv("weather.csv", try_parse_dates=True)
```

## 1. join

### 1.1 기본

pandas의 `merge`가 polars의 `join`이다. 인자 이름이 조금 다르다.

| | pandas `merge` | polars `join` |
|---|---|---|
| 키 | `on=`, `left_on=`, `right_on=` | 같다 |
| 방식 | `how=`: `"inner"`, `"left"`, `"right"`, `"outer"`, `"cross"` | `how=`: `"inner"`, `"left"`, `"right"`, `"full"`, `"cross"`, `"semi"`, `"anti"` |
| 겹치는 열 이름 | `suffixes=("_x", "_y")` | `suffix="_right"` (오른쪽에만 붙는다) |
| 관계 검증 | `validate="m:1"` | `validate="m:1"` |
| 결측 키끼리 맞추기 | 기본으로 맞춘다 | `nulls_equal=True`를 줘야 맞춘다 |
| 결과 순서 | 왼쪽 순서 유지(inner, left) | 보장 안 함, `maintain_order="left"` |
| 키 열 합치기(full) | 합친다 | `coalesce=True`를 줘야 합친다 |

항공편에 항공사 이름을 붙여 보자.

:::compare
```python title="pandas"
(pdf.merge(pairlines, on="carrier", how="left")
    [["carrier", "name", "flight"]].head(3))
```
```text
  carrier                    name  flight
0      UA   United Air Lines Inc.    1545
1      UA   United Air Lines Inc.    1714
2      AA  American Airlines Inc.    1141
```
```python title="polars"
(df.join(airlines, on="carrier", how="left",
         maintain_order="left")
   .select("carrier", "name", "flight").head(3))
```
```text
shape: (3, 3)
┌─────────┬────────────────────────┬────────┐
│ carrier ┆ name                   ┆ flight │
│ ---     ┆ ---                    ┆ ---    │
│ str     ┆ str                    ┆ i64    │
╞═════════╪════════════════════════╪════════╡
│ UA      ┆ United Air Lines Inc.  ┆ 1545   │
│ UA      ┆ United Air Lines Inc.  ┆ 1714   │
│ AA      ┆ American Airlines Inc. ┆ 1141   │
└─────────┴────────────────────────┴────────┘
```
:::

키 이름이 다르면 `left_on`, `right_on`이다. 키가 여럿이면 리스트로 준다. polars는 키 자리에 표현식도 받는다.

### 1.2 이름이 겹치는 열

`flights`와 `planes`에 모두 `year`가 있다. 항공편 연도와 기체 제작 연도다. pandas는 양쪽에 접미사를 붙이고, polars는 오른쪽에만 붙인다.

:::compare
```python title="pandas"
m = pdf.merge(pplanes, on="tailnum", how="left",
              suffixes=("", "_plane"))
m[["tailnum", "year", "year_plane", "seats"]].head(3)
```
```text
  tailnum  year  year_plane  seats
0  N14228  2013      1999.0  149.0
1  N24211  2013      1998.0  149.0
2  N619AA  2013      1990.0  178.0
```
```python title="polars"
j = df.join(planes, on="tailnum", how="left",
            suffix="_plane", maintain_order="left")
j.select("tailnum", "year", "year_plane", "seats").head(3)
```
```text
shape: (3, 4)
┌─────────┬──────┬────────────┬───────┐
│ tailnum ┆ year ┆ year_plane ┆ seats │
│ ---     ┆ ---  ┆ ---        ┆ ---   │
│ str     ┆ i64  ┆ f64        ┆ i64   │
╞═════════╪══════╪════════════╪═══════╡
│ N14228  ┆ 2013 ┆ 1999.0     ┆ 149   │
│ N24211  ┆ 2013 ┆ 1998.0     ┆ 149   │
│ N619AA  ┆ 2013 ┆ 1990.0     ┆ 178   │
└─────────┴──────┴────────────┴───────┘
```
:::

`seats`의 자료형도 보자. pandas는 기체 정보가 없는 행에 `NaN`을 넣느라 정수 열을 실수로 바꿨고, polars는 정수를 유지한 채 `null`을 넣었다.

### 1.3 관계 검증

조인 뒤 행 수가 갑자기 늘었다면 키가 한쪽에서 유일하지 않았던 것이다. `validate`로 미리 막는다. `"m:1"`은 오른쪽 키가 유일해야 한다는 뜻이다.

```python
df.join(airlines, on="carrier", validate="1:1")
```
```text
ComputeError: join keys did not fulfill 1:1 validation
```

```python
df.join(airlines, on="carrier", validate="m:1").height
```
```text
336776
```

### 1.4 결측 키

pandas는 키가 결측인 행끼리도 맞춰 붙인다. SQL과 polars는 결측 키를 서로 다른 값으로 보고 붙이지 않는다. pandas와 같게 하려면 `nulls_equal=True`를 준다.

:::compare
```python title="pandas"
pa = pd.DataFrame({"k": ["x", None], "v": [1, 2]})
pb = pd.DataFrame({"k": ["x", None], "w": [10, 20]})
pa.merge(pb, on="k")
```
```text
     k  v   w
0    x  1  10
1  NaN  2  20
```
```python title="polars"
a = pl.DataFrame({"k": ["x", None], "v": [1, 2]})
b = pl.DataFrame({"k": ["x", None], "w": [10, 20]})
a.join(b, on="k")
```
```text
shape: (1, 3)
┌─────┬─────┬─────┐
│ k   ┆ v   ┆ w   │
│ --- ┆ --- ┆ --- │
│ str ┆ i64 ┆ i64 │
╞═════╪═════╪═════╡
│ x   ┆ 1   ┆ 10  │
└─────┴─────┴─────┘
```
:::

### 1.5 full 조인과 키 열

pandas의 `outer`는 polars에서 `full`이다. polars는 기본으로 양쪽 키를 따로 남기고(`k`, `k_right`), `coalesce=True`를 주면 pandas처럼 하나로 합친다.

:::compare
```python title="pandas"
pa = pd.DataFrame({"k": [1, 2, 3]})
pb = pd.DataFrame({"k": [2, 3, 4], "v": [1, 2, 3]})
pa.merge(pb, on="k", how="outer")
```
```text
   k    v
0  1  NaN
1  2  1.0
2  3  2.0
3  4  3.0
```
```python title="polars"
a = pl.DataFrame({"k": [1, 2, 3]})
b = pl.DataFrame({"k": [2, 3, 4], "v": [1, 2, 3]})
a.join(b, on="k", how="full", coalesce=True).sort("k")
```
```text
shape: (4, 2)
┌─────┬──────┐
│ k   ┆ v    │
│ --- ┆ ---  │
│ i64 ┆ i64  │
╞═════╪══════╡
│ 1   ┆ null │
│ 2   ┆ 1    │
│ 3   ┆ 2    │
│ 4   ┆ 3    │
└─────┴──────┘
```
:::

## 2. 거르는 조인: semi, anti

오른쪽 표에 **있는지만** 보고 왼쪽 행을 거르는 조인이다. 오른쪽 열은 붙지 않고 행도 늘지 않는다. pandas에는 따로 없어서 `isin`이나 `merge(indicator=True)`로 흉내 낸다.

`planes`에 정보가 없는 기체로 운항한 편을 찾아 보자(anti). 반대로 정보가 있는 편만 남기는 것이 semi다.

:::compare
```python title="pandas"
miss = pdf[~pdf["tailnum"].isin(pplanes["tailnum"])]
len(miss), miss["tailnum"].nunique()
```
```text
(52606, 721)
```
```python title="polars"
miss = df.join(planes, on="tailnum", how="anti")
miss.height, miss["tailnum"].n_unique()
```
```text
(52606, 722)
```
:::

pandas의 `nunique`는 결측을 세지 않고 polars의 `n_unique`는 `null`도 값 하나로 센다. 그래서 1 차이가 난다. 키가 여러 열이면 `isin`으로는 번거로워지는데, semi·anti 조인은 `on=[...]`만 바꾸면 된다.

## 3. cross 조인

모든 조합을 만든다. pandas와 polars 모두 `how="cross"`다.

```python
(df.select("origin").unique().sort("origin")
   .join(pl.DataFrame({"month": [1, 7]}), how="cross"))
```
```text
shape: (6, 2)
┌────────┬───────┐
│ origin ┆ month │
│ ---    ┆ ---   │
│ str    ┆ i64   │
╞════════╪═══════╡
│ EWR    ┆ 1     │
│ EWR    ┆ 7     │
│ JFK    ┆ 1     │
│ JFK    ┆ 7     │
│ LGA    ┆ 1     │
│ LGA    ┆ 7     │
└────────┴───────┘
```

## 4. 가장 가까운 시각으로 붙이기: join_asof

항공편 출발 시각에 날씨를 붙이고 싶은데 날씨 기록 시각이 정확히 같지 않을 수 있다. 이럴 때 "출발 시각 이전의 가장 최근 기록"을 붙이는 것이 asof 조인이다. pandas의 `merge_asof`와 같고, 두 표 모두 시각 순으로 정렬돼 있어야 한다.

![05:40 항공편은 05:00 기록, 06:30 항공편은 06:00 기록에 붙고, 08:30 항공편은 가장 가까운 이전 기록이 2시간 30분 전이라 허용 범위를 넘어 null이 되는 asof 조인](./figures/fig-pl-asof.svg)

:::compare
```python title="pandas"
pa = pdf[["origin", "time_hour", "flight"]].sort_values("time_hour")
pw = pweather[["origin", "time_hour", "temp"]].sort_values("time_hour")
pj = pd.merge_asof(pa, pw, on="time_hour", by="origin",
                   direction="backward",
                   tolerance=pd.Timedelta("2h"))
pj["temp"].isna().sum()
```
```text
np.int64(861)
```
```python title="polars"
a = df.select("origin", "time_hour", "flight").sort("time_hour")
w = weather.select("origin", "time_hour", "temp").sort("time_hour")
j = a.join_asof(w, on="time_hour", by="origin",
                strategy="backward", tolerance="2h")
j["temp"].null_count()
```
```text
861
```
:::

| | pandas `merge_asof` | polars `join_asof` |
|---|---|---|
| 방향 | `direction=`: `"backward"`, `"forward"`, `"nearest"` | `strategy=`: `"backward"`, `"forward"`, `"nearest"` |
| 그룹 키 | `by=` | `by=` |
| 허용 범위 | `tolerance=pd.Timedelta("2h")` | `tolerance="2h"` |
| 정확히 같은 시각 허용 | `allow_exact_matches=True` | `allow_exact_matches=True` |

## 5. 범위 조건 조인: join_where

등호가 아닌 조건으로 붙여야 할 때가 있다. 예를 들어 "항공편 날짜가 프로모션 기간 안에 드는가"다. pandas에서는 cross 조인 후 거르거나 `IntervalIndex`를 써야 한다. polars는 `join_where`에 조건 표현식을 준다.

:::compare
```python title="pandas"
ppromo = pd.DataFrame({
    "promo": ["winter", "summer"],
    "start": pd.to_datetime(["2013-01-01", "2013-07-01"], utc=True),
    "end": pd.to_datetime(["2013-01-07", "2013-07-07"], utc=True),
})
x = pdf[["time_hour", "flight"]].merge(ppromo, how="cross")
x = x[(x["time_hour"] >= x["start"]) & (x["time_hour"] < x["end"])]
x.groupby("promo").size()
```
```text
promo
summer    5299
winter    5025
dtype: int64
```
```python title="polars"
from datetime import datetime, timezone
utc = timezone.utc
promo = pl.DataFrame({
    "promo": ["winter", "summer"],
    "start": [datetime(2013, 1, 1, tzinfo=utc), datetime(2013, 7, 1, tzinfo=utc)],
    "end": [datetime(2013, 1, 7, tzinfo=utc), datetime(2013, 7, 7, tzinfo=utc)],
})
(df.select("time_hour", "flight")
   .join_where(promo,
               pl.col("time_hour") >= pl.col("start"),
               pl.col("time_hour") < pl.col("end"))
   .group_by("promo").len().sort("promo"))
```
```text
shape: (2, 2)
┌────────┬──────┐
│ promo  ┆ len  │
│ ---    ┆ ---  │
│ str    ┆ u32  │
╞════════╪══════╡
│ summer ┆ 5299 │
│ winter ┆ 5025 │
└────────┴──────┘
```
:::

pandas 쪽은 33만 행 × 2행의 cross 조인을 먼저 만든다. 범위 표가 커지면 메모리가 터진다. `join_where`는 범위 조건을 직접 처리하므로 그런 중간 결과를 만들지 않는다.

## 6. 이어 붙이기: concat

### 6.1 세로

:::compare
```python title="pandas"
p1 = pd.DataFrame({"a": [1, 2]})
p2 = pd.DataFrame({"a": [3]})
pd.concat([p1, p2], ignore_index=True)
```
```text
   a
0  1
1  2
2  3
```
```python title="polars"
d1 = pl.DataFrame({"a": [1, 2]})
d2 = pl.DataFrame({"a": [3]})
pl.concat([d1, d2])
```
```text
shape: (3, 1)
┌─────┐
│ a   │
│ --- │
│ i64 │
╞═════╡
│ 1   │
│ 2   │
│ 3   │
└─────┘
```
:::

인덱스가 없으니 `ignore_index=True`가 필요 없다. 대신 polars는 **열 이름과 자료형이 정확히 같아야** 한다. 정수와 실수처럼 자료형이 다르면 오류가 나므로 `how="vertical_relaxed"`로 상위 자료형에 맞춘다.

```python
pl.concat([pl.DataFrame({"a": [1]}), pl.DataFrame({"a": [1.5]})])
```
```text
SchemaError: type Float64 is incompatible with expected type Int64
```

```python
pl.concat([pl.DataFrame({"a": [1]}), pl.DataFrame({"a": [1.5]})],
          how="vertical_relaxed")
```
```text
shape: (2, 1)
┌─────┐
│ a   │
│ --- │
│ f64 │
╞═════╡
│ 1.0 │
│ 1.5 │
└─────┘
```

### 6.2 열이 다른 표: diagonal

pandas의 `concat`은 열이 달라도 합치고 없는 칸을 `NaN`으로 채운다. polars에서 이 동작은 `how="diagonal"`이다.

:::compare
```python title="pandas"
pd.concat([pd.DataFrame({"x": [1]}),
           pd.DataFrame({"y": ["a"]})], ignore_index=True)
```
```text
     x    y
0  1.0  NaN
1  NaN    a
```
```python title="polars"
pl.concat([pl.DataFrame({"x": [1]}),
           pl.DataFrame({"y": ["a"]})], how="diagonal")
```
```text
shape: (2, 2)
┌──────┬──────┐
│ x    ┆ y    │
│ ---  ┆ ---  │
│ i64  ┆ str  │
╞══════╪══════╡
│ 1    ┆ null │
│ null ┆ a    │
└──────┴──────┘
```
:::

### 6.3 가로

pandas의 `concat(axis=1)`은 인덱스로 맞춰 붙인다. polars의 `how="horizontal"`은 위치로 붙인다. 길이가 다르면 짧은 쪽을 `null`로 채운다. 키로 맞춰 붙이려면 `join`이나 `how="align"`을 쓴다.

```python
pl.concat([pl.DataFrame({"a": [1, 2]}),
           pl.DataFrame({"b": ["x", "y"]})], how="horizontal")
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

| 방식 | polars `how=` | pandas |
|---|---|---|
| 세로, 같은 스키마 | `"vertical"` (기본) | `concat` |
| 세로, 자료형 맞춤 | `"vertical_relaxed"` | `concat` (자동으로 맞춘다) |
| 세로, 열 합집합 | `"diagonal"`, `"diagonal_relaxed"` | `concat` |
| 가로, 위치 기준 | `"horizontal"` | `concat(axis=1)` (인덱스 기준) |
| 키로 정렬해 합침 | `"align"` | `concat(axis=1)` + 인덱스 |

## 7. 넓은 표와 긴 표

### 7.1 넓게: pivot

pandas의 `pivot_table`이 polars의 `pivot`이다. `on`(새 열이 될 값), `index`(행), `values`(칸), `aggregate_function`을 준다. 공항별, 월별 평균 지연표를 만들어 보자.

:::compare
```python title="pandas"
(pdf.pivot_table(index="month", columns="origin",
                 values="dep_delay", aggfunc="mean")
    .round(1).head(3))
```
```text
origin   EWR   JFK   LGA
month                   
1       14.9   8.6   5.6
2       13.1  11.8   7.0
3       18.1  10.7  10.2
```
```python title="polars"
(df.pivot(on="origin", index="month", values="dep_delay",
          aggregate_function="mean", sort_columns=True)
   .sort("month")
   .with_columns(pl.exclude("month").round(1))
   .head(3))
```
```text
shape: (3, 4)
┌───────┬──────┬──────┬──────┐
│ month ┆ EWR  ┆ JFK  ┆ LGA  │
│ ---   ┆ ---  ┆ ---  ┆ ---  │
│ i64   ┆ f64  ┆ f64  ┆ f64  │
╞═══════╪══════╪══════╪══════╡
│ 1     ┆ 14.9 ┆ 8.6  ┆ 5.6  │
│ 2     ┆ 13.1 ┆ 11.8 ┆ 7.0  │
│ 3     ┆ 18.1 ┆ 10.7 ┆ 10.2 │
└───────┴──────┴──────┴──────┘
```
:::

`aggregate_function`에는 `"sum"`, `"mean"`, `"median"`, `"min"`, `"max"`, `"first"`, `"last"`, `"len"`을 문자열로 주거나 표현식(`pl.element().quantile(0.9)`)을 준다. 집계 없이 칸이 하나씩이면 생략한다.

`pivot`은 결과 열을 데이터에서 알아내야 하므로 즉시 실행에서만 쓸 수 있다. 지연 실행에서 쓰려면 새 열이 될 값을 `on_columns=`로 미리 알려 준다. 그룹 집계 뒤에 피벗하는 대신 처음부터 조건부 집계로 넓은 표를 만들 수도 있다.

```python
(df.group_by("month")
   .agg([pl.col("dep_delay").filter(pl.col("origin") == o).mean().round(1).alias(o)
         for o in ["EWR", "JFK", "LGA"]])
   .sort("month").head(3))
```
```text
shape: (3, 4)
┌───────┬──────┬──────┬──────┐
│ month ┆ EWR  ┆ JFK  ┆ LGA  │
│ ---   ┆ ---  ┆ ---  ┆ ---  │
│ i64   ┆ f64  ┆ f64  ┆ f64  │
╞═══════╪══════╪══════╪══════╡
│ 1     ┆ 14.9 ┆ 8.6  ┆ 5.6  │
│ 2     ┆ 13.1 ┆ 11.8 ┆ 7.0  │
│ 3     ┆ 18.1 ┆ 10.7 ┆ 10.2 │
└───────┴──────┴──────┴──────┘
```

### 7.2 길게: unpivot

pandas의 `melt`가 polars의 `unpivot`이다. `index`(그대로 둘 열)와 `on`(세로로 내릴 열)을 준다. `on`에는 셀렉터를 쓸 수 있다.

:::compare
```python title="pandas"
pdf.melt(id_vars=["carrier", "flight"],
         value_vars=["dep_delay", "arr_delay"]).head(3)
```
```text
  carrier  flight   variable  value
0      UA    1545  dep_delay    2.0
1      UA    1714  dep_delay    4.0
2      AA    1141  dep_delay    2.0
```
```python title="polars"
df.unpivot(on=["dep_delay", "arr_delay"],
           index=["carrier", "flight"]).head(3)
```
```text
shape: (3, 4)
┌─────────┬────────┬───────────┬───────┐
│ carrier ┆ flight ┆ variable  ┆ value │
│ ---     ┆ ---    ┆ ---       ┆ ---   │
│ str     ┆ i64    ┆ str       ┆ f64   │
╞═════════╪════════╪═══════════╪═══════╡
│ UA      ┆ 1545   ┆ dep_delay ┆ 2.0   │
│ UA      ┆ 1714   ┆ dep_delay ┆ 4.0   │
│ AA      ┆ 1141   ┆ dep_delay ┆ 2.0   │
└─────────┴────────┴───────────┴───────┘
```
:::

### 7.3 그 밖의 모양 바꾸기

| 하는 일 | pandas | polars |
|---|---|---|
| 행과 열 바꾸기 | `T`, `transpose()` | `transpose(include_header=True)` |
| 리스트 칸을 행으로 | `explode(col)` | `explode(col)` |
| 행을 리스트로 모으기 | `groupby().agg(list)` | `group_by().agg(pl.col(c))`, `implode()` |
| 그룹별로 나누기 | `dict(tuple(groupby(c)))` | `partition_by(c, as_dict=True)` |
| 구조체를 열로 | `json_normalize` | `unnest(col)` |
| 다중 인덱스 쌓기 | `stack()`, `unstack()` | `unpivot()`, `pivot()` |

`partition_by`는 그룹마다 따로 저장하거나 모델을 따로 맞출 때 쓴다. `as_dict=True`의 키는 키 열이 하나여도 튜플이다.

```python
parts = df.partition_by("origin", as_dict=True)
{k: v.height for k, v in parts.items()}
```
```text
{('EWR',): 120835, ('LGA',): 104662, ('JFK',): 111279}
```

## 정리

- `merge`는 `join`. `outer`는 `full`, 접미사는 `suffix` 하나(오른쪽에만). 행 순서가 필요하면 `maintain_order="left"`.
- polars는 결측 키끼리 붙이지 않는다(pandas는 붙인다). 필요하면 `nulls_equal=True`. full 조인의 키를 합치려면 `coalesce=True`.
- `validate="m:1"`로 조인 뒤 행이 불어나는 사고를 막는다.
- `isin`으로 흉내 내던 거르기는 `how="semi"`, `how="anti"`. `merge_asof`는 `join_asof`, 범위 조건은 `join_where`.
- `concat`은 스키마가 같아야 한다. 자료형이 다르면 `vertical_relaxed`, 열이 다르면 `diagonal`, 가로는 위치 기준 `horizontal`.
- `pivot_table`은 `pivot(on=, index=, values=, aggregate_function=)`, `melt`는 `unpivot(on=, index=)`.

## 참고자료

- [Polars 사용자 가이드: Joins](https://docs.pola.rs/user-guide/transformations/joins/)
- [Polars 사용자 가이드: Concatenation](https://docs.pola.rs/user-guide/transformations/concatenation/)
- [Polars 사용자 가이드: Pivots](https://docs.pola.rs/user-guide/transformations/pivot/)
- [Polars 사용자 가이드: Unpivots](https://docs.pola.rs/user-guide/transformations/unpivot/)
- [pandas 사용자 가이드: Merge, join, concatenate and compare](https://pandas.pydata.org/docs/user_guide/merging.html)
