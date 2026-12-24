---
title: 'polars 자료형별 기능: 문자열, 범주, 날짜·시간, 리스트, 구조체'
published: 2026-12-05
draft: false
description: 'pandas의 .str, .dt, category에 해당하는 polars의 str, dt 네임스페이스와 Categorical, Enum을 나란히 비교하고, pandas에는 없는 리스트(List)와 구조체(Struct) 자료형으로 중첩 데이터를 다루는 법을 정리했다.'
series: 'pandas에서 polars로'
seriesOrder: 3
tags: ['데이터 전처리', 'Python']
---

pandas에서 문자열은 `.str`, 날짜는 `.dt`, 범주는 `.cat` 접근자로 다룬다. polars도 같은 이름의 **네임스페이스**를 표현식에 붙인다(`pl.col("c").str...`). 이름이 비슷해서 금방 익숙해지지만, 같은 이름인데 동작이 다른 함수가 몇 개 있다. 이 글 뒷부분에서는 pandas에는 사실상 없는 **리스트**와 **구조체** 자료형을 다룬다. pandas 쪽은 `pdf`, polars 쪽은 `df`다.

```python
import pandas as pd
import polars as pl

pdf = pd.read_csv("flights.csv", parse_dates=["time_hour"])
df = pl.read_csv("flights.csv", try_parse_dates=True)
pap = pd.read_csv("airports.csv")
ap = pl.read_csv("airports.csv")
```

## 1. 문자열: str

### 1.1 대응표

| 하는 일 | pandas `.str` | polars `.str` |
|---|---|---|
| 대소문자 | `upper()`, `lower()`, `title()` | `to_uppercase()`, `to_lowercase()`, `to_titlecase()` |
| 길이 | `len()` | `len_chars()` (`len_bytes()`는 바이트 수) |
| 포함 | `contains(pat)` | `contains(pat)` (정규식), `contains(pat, literal=True)` |
| 여러 패턴 중 하나 | `contains("a\|b")` | `contains_any(["a", "b"])` |
| 시작·끝 | `startswith()`, `endswith()` | `starts_with()`, `ends_with()` |
| 바꾸기(전부) | `replace(pat, rep)` | `replace_all(pat, rep)` |
| 바꾸기(첫 번째) | `replace(pat, rep, n=1)` | `replace(pat, rep)` |
| 추출 | `extract(pat)` | `extract(pat, group_index)`, `extract_groups(pat)` |
| 모두 추출 | `findall(pat)` | `extract_all(pat)` |
| 자르기 | `str[0:3]`, `slice(0, 3)` | `slice(0, 3)`, `head(3)`, `tail(3)` |
| 나누기 | `split(sep)` | `split(sep)` → 리스트, `split_exact(sep, n)` → 구조체 |
| 공백 제거 | `strip()` | `strip_chars()` |
| 채우기 | `zfill(5)`, `pad(...)` | `zfill(5)`, `pad_start()`, `pad_end()` |
| 숫자로 | `pd.to_numeric(s)` | `to_integer()`, `cast(pl.Float64)` |
| 날짜로 | `pd.to_datetime(s, format=)` | `to_date(format)`, `to_datetime(format)`, `strptime(...)` |
| 이어 붙이기(열 안에서) | `cat(sep=)` | `join(sep)` |

### 1.2 이름은 같은데 다른 것: replace

**pandas `str.replace`는 모두 바꾸고, polars `str.replace`는 첫 번째만 바꾼다.** 옮겨 쓸 때 가장 많이 틀리는 곳이다.

:::compare
```python title="pandas"
pd.Series(["a-b-c"]).str.replace("-", "+").tolist()
```
```text
['a+b+c']
```
```python title="polars"
pl.Series(["a-b-c"]).str.replace("-", "+").to_list()
```
```text
['a+b-c']
```
:::

모두 바꾸려면 `replace_all`이다. 여러 패턴을 한꺼번에 바꾸는 `replace_many`도 있다.

```python
s = pl.Series(["a-b_c"])
s.str.replace_all("-", "+").to_list(), s.str.replace_many(["-", "_"], ["+", "*"]).to_list()
```
```text
(['a+b_c'], ['a+b*c'])
```

### 1.3 검색과 추출

공항 이름에서 "International"이 들어간 곳을 세고, 첫 단어를 뽑아 보자.

:::compare
```python title="pandas"
pap["name"].str.contains("International").sum()
```
```text
np.int64(18)
```
```python title="polars"
ap.select(pl.col("name").str.contains("International").sum()).item()
```
```text
18
```
:::

:::compare
```python title="pandas"
pap.assign(
    first=pap["name"].str.extract(r"^(\w+)", expand=False),
    n_char=pap["name"].str.len(),
)[["name", "first", "n_char"]].head(3)
```
```text
                            name       first  n_char
0              Lansdowne Airport   Lansdowne      17
1  Moton Field Municipal Airport       Moton      29
2            Schaumburg Regional  Schaumburg      19
```
```python title="polars"
ap.select(
    "name",
    first=pl.col("name").str.extract(r"^(\w+)", 1),
    n_char=pl.col("name").str.len_chars(),
).head(3)
```
```text
shape: (3, 3)
┌───────────────────────────┬────────────┬────────┐
│ name                      ┆ first      ┆ n_char │
│ ---                       ┆ ---        ┆ ---    │
│ str                       ┆ str        ┆ u32    │
╞═══════════════════════════╪════════════╪════════╡
│ Lansdowne Airport         ┆ Lansdowne  ┆ 17     │
│ Moton Field Municipal Ai… ┆ Moton      ┆ 29     │
│ Schaumburg Regional       ┆ Schaumburg ┆ 19     │
└───────────────────────────┴────────────┴────────┘
```
:::

이름 있는 그룹을 여러 개 뽑으면 pandas는 열 여러 개를, polars는 구조체 하나를 돌려준다. 구조체는 `unnest`로 펼친다(5절).

:::compare
```python title="pandas"
pap["tzone"].str.extract(r"(?P<region>\w+)/(?P<city>\w+)").head(3)
```
```text
    region      city
0  America  New_York
1  America   Chicago
2  America   Chicago
```
```python title="polars"
ap.select(
    pl.col("tzone").str.extract_groups(r"(?P<region>\w+)/(?P<city>\w+)")
).unnest("tzone").head(3)
```
```text
shape: (3, 2)
┌─────────┬──────────┐
│ region  ┆ city     │
│ ---     ┆ ---      │
│ str     ┆ str      │
╞═════════╪══════════╡
│ America ┆ New_York │
│ America ┆ Chicago  │
│ America ┆ Chicago  │
└─────────┴──────────┘
```
:::

### 1.4 나누기

`split`의 결과는 pandas에서 리스트를 담은 `object` 열이고, polars에서는 정식 **리스트 자료형**이다. 정해진 개수로 나눠 열로 펼치고 싶으면 `split_exact`가 구조체를 돌려준다. pandas의 `expand=True`에 해당한다.

:::compare
```python title="pandas"
pap["tzone"].str.split("/", n=1, expand=True).head(3)
```
```text
         0         1
0  America  New_York
1  America   Chicago
2  America   Chicago
```
```python title="polars"
ap.select(
    pl.col("tzone").str.split_exact("/", 1)
).unnest("tzone").head(3)
```
```text
shape: (3, 2)
┌─────────┬──────────┐
│ field_0 ┆ field_1  │
│ ---     ┆ ---      │
│ str     ┆ str      │
╞═════════╪══════════╡
│ America ┆ New_York │
│ America ┆ Chicago  │
│ America ┆ Chicago  │
└─────────┴──────────┘
```
:::

## 2. 범주: Categorical과 Enum

pandas의 `category`에 해당하는 것이 둘 있다.

- `pl.Categorical`: 범주를 데이터에서 그때그때 정한다. 문자열이 반복될 때 메모리를 줄이려고 쓴다.
- `pl.Enum([...])`: 범주와 **순서**를 미리 정한다. 목록에 없는 값이 들어오면 오류가 난다. pandas의 `pd.CategoricalDtype(categories, ordered=True)`에 해당한다.

순서가 있는 범주(요일, 등급, 응답 척도)는 `Enum`을 쓴다. 정렬과 비교가 정한 순서를 따른다.

:::compare
```python title="pandas"
order = pd.CategoricalDtype(["LGA", "JFK", "EWR"], ordered=True)
(pdf["origin"].astype(order)
    .sort_values().drop_duplicates().tolist())
```
```text
['LGA', 'JFK', 'EWR']
```
```python title="polars"
order = pl.Enum(["LGA", "JFK", "EWR"])
(df["origin"].cast(order)
    .sort().unique(maintain_order=True).to_list())
```
```text
['LGA', 'JFK', 'EWR']
```
:::

```python
pl.Series(["LGA", "ICN"]).cast(order)
```
```text
InvalidOperationError: conversion from `str` to `enum` failed in column '' for 1 out of 2 values: ["ICN"]
```

`Enum`의 범주 목록은 `order.categories`로, 실제로 나온 값은 `unique()`로 본다. `Categorical`은 정렬할 때 문자열 순서를 따른다.

## 3. 날짜와 시간: dt

### 3.1 만들기와 파싱

`flights`에는 연, 월, 일과 `sched_dep_time`(517 → 5시 17분)이 따로 있다. 이것으로 예정 출발 시각을 만들어 보자. pandas는 `pd.to_datetime`에 열 이름이 정해진 DataFrame을 넘기고, polars는 `pl.datetime`에 표현식을 넘긴다.

:::compare
```python title="pandas"
pdf["sched"] = pd.to_datetime(pd.DataFrame({
    "year": pdf["year"], "month": pdf["month"],
    "day": pdf["day"],
    "hour": pdf["sched_dep_time"] // 100,
    "minute": pdf["sched_dep_time"] % 100,
}))
pdf["sched"].head(3)
```
```text
0   2013-01-01 05:15:00
1   2013-01-01 05:29:00
2   2013-01-01 05:40:00
Name: sched, dtype: datetime64[us]
```
```python title="polars"
df = df.with_columns(
    sched=pl.datetime(
        "year", "month", "day",
        pl.col("sched_dep_time") // 100,
        pl.col("sched_dep_time") % 100,
    )
)
df["sched"].head(3)
```
```text
shape: (3,)
Series: 'sched' [datetime[μs]]
[
	2013-01-01 05:15:00
	2013-01-01 05:29:00
	2013-01-01 05:40:00
]
```
:::

날짜만 필요하면 `pl.date(...)`다. 문자열은 `str.to_date`, `str.to_datetime`에 형식을 준다.

:::compare
```python title="pandas"
pd.to_datetime(pd.Series(["2013/01/05", "2013/12/31"]), format="%Y/%m/%d")
```
```text
0   2013-01-05
1   2013-12-31
dtype: datetime64[us]
```
```python title="polars"
pl.Series(["2013/01/05", "2013/12/31"]).str.to_date("%Y/%m/%d")
```
```text
shape: (2,)
Series: '' [date]
[
	2013-01-05
	2013-12-31
]
```
:::

### 3.2 성분 꺼내기

이름이 거의 같다. **요일 번호만 조심한다.** pandas `weekday`는 월요일이 0, polars `weekday()`는 월요일이 1이다(ISO 방식, 일요일 7).

:::compare
```python title="pandas"
d = pdf["sched"]
pd.DataFrame({
    "month": d.dt.month, "weekday": d.dt.weekday,
    "hour": d.dt.hour, "quarter": d.dt.quarter,
}).head(3)
```
```text
   month  weekday  hour  quarter
0      1        1     5        1
1      1        1     5        1
2      1        1     5        1
```
```python title="polars"
d = pl.col("sched")
df.select(
    month=d.dt.month(), weekday=d.dt.weekday(),
    hour=d.dt.hour(), quarter=d.dt.quarter(),
).head(3)
```
```text
shape: (3, 4)
┌───────┬─────────┬──────┬─────────┐
│ month ┆ weekday ┆ hour ┆ quarter │
│ ---   ┆ ---     ┆ ---  ┆ ---     │
│ i8    ┆ i8      ┆ i8   ┆ i8      │
╞═══════╪═════════╪══════╪═════════╡
│ 1     ┆ 2       ┆ 5    ┆ 1       │
│ 1     ┆ 2       ┆ 5    ┆ 1       │
│ 1     ┆ 2       ┆ 5    ┆ 1       │
└───────┴─────────┴──────┴─────────┘
```
:::

2013년 1월 1일은 화요일이다. pandas는 1, polars는 2다.

| 하는 일 | pandas `.dt` | polars `.dt` |
|---|---|---|
| 날짜 부분만 | `date`, `normalize()` | `date()`, `truncate("1d")` |
| 몇째 주 | `isocalendar().week` | `week()` |
| 연중 며칠째 | `dayofyear` | `ordinal_day()` |
| 요일 이름 | `day_name()` | `strftime("%A")` |
| 서식 문자열 | `strftime(fmt)` | `strftime(fmt)`, `to_string(fmt)` |
| 월초·월말 | `+ MonthBegin(-1)`, `+ MonthEnd(0)` | `month_start()`, `month_end()` |
| 유닉스 시간 | `astype("int64")` | `epoch("s")`, `timestamp("ms")` |
| 윤년 | `is_leap_year` | `is_leap_year()` |
| 영업일 | `pd.offsets.BDay` | `add_business_days()`, `is_business_day()` |

### 3.3 내림과 더하기: truncate, offset_by

시각을 주·월 단위로 내리는 것은 `truncate`다. pandas의 `dt.floor`(고정 길이만 된다)나 `dt.to_period(...).dt.start_time`에 해당한다. 기간 문자열은 `1h`, `1d`, `1w`, `1mo`, `1q`, `1y`처럼 쓴다. 주는 월요일에서 시작한다.

:::compare
```python title="pandas"
d = pdf["sched"]
pd.DataFrame({
    "week": d.dt.to_period("W").dt.start_time,
    "month": d.dt.to_period("M").dt.start_time,
}).iloc[[0, -1]]
```
```text
             week      month
0      2012-12-31 2013-01-01
336775 2013-09-30 2013-09-01
```
```python title="polars"
d = pl.col("sched")
df.select(
    week=d.dt.truncate("1w"),
    month=d.dt.truncate("1mo"),
)[[0, -1]]
```
```text
shape: (2, 2)
┌─────────────────────┬─────────────────────┐
│ week                ┆ month               │
│ ---                 ┆ ---                 │
│ datetime[μs]        ┆ datetime[μs]        │
╞═════════════════════╪═════════════════════╡
│ 2012-12-31 00:00:00 ┆ 2013-01-01 00:00:00 │
│ 2013-09-30 00:00:00 ┆ 2013-09-01 00:00:00 │
└─────────────────────┴─────────────────────┘
```
:::

달력 단위로 더하기는 `offset_by`다. 1월 31일에 한 달을 더하면 2월 말일이 된다. pandas의 `DateOffset`과 같다.

:::compare
```python title="pandas"
pd.Series(pd.to_datetime(["2013-01-31"])) + pd.DateOffset(months=1)
```
```text
0   2013-02-28
dtype: datetime64[us]
```
```python title="polars"
pl.select(pl.date(2013, 1, 31).dt.offset_by("1mo")).item()
```
```text
datetime.date(2013, 2, 28)
```
:::

### 3.4 시간 간격: Duration

두 시각의 차이는 `Duration`이다. 분이나 시간으로 바꾸는 함수는 `total_*`다. 출발 예정 시각과 실제 시각 차이로 지연을 다시 계산해 보자. 다음 날로 넘어간 출발은 무시한다.

:::compare
```python title="pandas"
dep = pdf["sched"] + pd.to_timedelta(pdf["dep_delay"], unit="min")
((dep - pdf["sched"]).dt.total_seconds() / 60).head(3)
```
```text
0    2.0
1    4.0
2    2.0
dtype: float64
```
```python title="polars"
dep = pl.col("sched") + pl.duration(minutes=pl.col("dep_delay"))
df.select(
    delay=(dep - pl.col("sched")).dt.total_minutes()
).head(3)
```
```text
shape: (3, 1)
┌───────┐
│ delay │
│ ---   │
│ i64   │
╞═══════╡
│ 2     │
│ 4     │
│ 2     │
└───────┘
```
:::

### 3.5 시간대

`time_hour`는 UTC로 저장돼 있다. 시간대를 **붙이는 것**(시각은 그대로, 표시만 바꿈)과 **바꾸는 것**(같은 순간을 다른 지역 시각으로)을 구분한다.

| 하는 일 | pandas | polars |
|---|---|---|
| 시간대 붙이기 | `tz_localize("Asia/Seoul")` | `replace_time_zone("Asia/Seoul")` |
| 시간대 바꾸기 | `tz_convert("America/New_York")` | `convert_time_zone("America/New_York")` |
| 시간대 떼기 | `tz_localize(None)` | `replace_time_zone(None)` |

:::compare
```python title="pandas"
pdf["time_hour"].dt.tz_convert("America/New_York").head(2)
```
```text
0   2013-01-01 05:00:00-05:00
1   2013-01-01 05:00:00-05:00
Name: time_hour, dtype: datetime64[us, America/New_York]
```
```python title="polars"
df.select(
    pl.col("time_hour").dt.convert_time_zone("America/New_York")
).head(2)
```
```text
shape: (2, 1)
┌───────────────────────────┐
│ time_hour                 │
│ ---                       │
│ datetime[μs,              │
│ America/New_York]         │
╞═══════════════════════════╡
│ 2013-01-01 05:00:00 EST   │
│ 2013-01-01 05:00:00 EST   │
└───────────────────────────┘
```
:::

### 3.6 날짜 범위

:::compare
```python title="pandas"
pd.date_range("2013-01-01", "2013-01-10", freq="3D")
```
```text
DatetimeIndex(['2013-01-01', '2013-01-04', '2013-01-07',
               '2013-01-10'],
              dtype='datetime64[us]', freq='3D')
```
```python title="polars"
pl.date_range(pl.date(2013, 1, 1), pl.date(2013, 1, 10), "3d", eager=True)
```
```text
shape: (4,)
Series: 'date' [date]
[
	2013-01-01
	2013-01-04
	2013-01-07
	2013-01-10
]
```
:::

시각 범위는 `pl.datetime_range`다. `eager=True`를 빼면 Series 대신 표현식을 돌려주어 `select` 안에서 쓸 수 있다.

## 4. 리스트: List

polars는 한 칸에 리스트를 담는 자료형이 있고, 그 안을 다루는 `.list` 네임스페이스가 있다. pandas에서는 `object` 열에 파이썬 리스트를 넣고 `apply`로 다뤄야 해서 느리다.

### 4.1 만들기와 기본 연산

그룹별로 값을 리스트로 모으는 것이 가장 흔한 출처다. 항공사별 목적지 목록을 만들자.

:::compare
```python title="pandas"
pdest = (pdf.groupby("carrier")["dest"]
         .agg(lambda s: list(s.unique()))
         .reset_index())
pdest["n"] = pdest["dest"].apply(len)
pdest["has_lax"] = pdest["dest"].apply(lambda x: "LAX" in x)
pdest.head(3)
```
```text
  carrier                                               dest  \
0      9E  [MSP, IAD, BUF, SYR, ROC, BWI, ORD, IND, BNA, ...   
1      AA  [MIA, ORD, DFW, SJU, MCO, FLL, LAX, SFO, BOS, ...   
2      AS                                              [SEA]   

    n  has_lax  
0  49    False  
1  19     True  
2   1    False  
```
```python title="polars"
dest = (df.group_by("carrier")
        .agg(pl.col("dest").unique().sort())
        .sort("carrier"))
dest = dest.with_columns(
    n=pl.col("dest").list.len(),
    has_lax=pl.col("dest").list.contains("LAX"),
)
dest.head(3)
```
```text
shape: (3, 4)
┌─────────┬─────────────────────────┬─────┬─────────┐
│ carrier ┆ dest                    ┆ n   ┆ has_lax │
│ ---     ┆ ---                     ┆ --- ┆ ---     │
│ str     ┆ list[str]               ┆ u32 ┆ bool    │
╞═════════╪═════════════════════════╪═════╪═════════╡
│ 9E      ┆ ["ATL", "AUS", … "TYS"] ┆ 49  ┆ false   │
│ AA      ┆ ["AUS", "BOS", … "TPA"] ┆ 19  ┆ true    │
│ AS      ┆ ["SEA"]                 ┆ 1   ┆ false   │
└─────────┴─────────────────────────┴─────┴─────────┘
```
:::

| 하는 일 | polars `.list` |
|---|---|
| 길이, 합, 평균, 최대 | `len()`, `sum()`, `mean()`, `max()` |
| i번째 원소 | `get(i)`, `first()`, `last()` |
| 일부 | `slice()`, `head(n)`, `tail(n)` |
| 포함 여부 | `contains(x)` |
| 정렬, 고유값 | `sort()`, `unique()`, `n_unique()` |
| 집합 연산 | `set_union()`, `set_intersection()`, `set_difference()` |
| 문자열로 잇기 | `join(sep)` |
| 원소마다 표현식 | `eval(pl.element()...)` |
| 행으로 펼치기 | `explode()` |

### 4.2 원소마다 계산: list.eval

`list.eval` 안에서 `pl.element()`는 리스트의 원소 하나를 뜻한다. 표현식을 그대로 쓸 수 있어서 `apply` 없이 빠르게 계산한다.

```python
dest.select(
    "carrier",
    first3=pl.col("dest").list.head(3),
    west=pl.col("dest").list.eval(
        pl.element().filter(pl.element().is_in(["LAX", "SFO", "SEA"]))
    ),
).head(4)
```
```text
shape: (4, 3)
┌─────────┬───────────────────────┬───────────────────────┐
│ carrier ┆ first3                ┆ west                  │
│ ---     ┆ ---                   ┆ ---                   │
│ str     ┆ list[str]             ┆ list[str]             │
╞═════════╪═══════════════════════╪═══════════════════════╡
│ 9E      ┆ ["ATL", "AUS", "AVL"] ┆ []                    │
│ AA      ┆ ["AUS", "BOS", "DFW"] ┆ ["LAX", "SEA", "SFO"] │
│ AS      ┆ ["SEA"]               ┆ ["SEA"]               │
│ B6      ┆ ["ABQ", "ACK", "AUS"] ┆ ["LAX", "SEA", "SFO"] │
└─────────┴───────────────────────┴───────────────────────┘
```

### 4.3 펼치기: explode

리스트를 행으로 펼치는 것은 pandas와 polars 모두 `explode`다.

:::compare
```python title="pandas"
pdest[["carrier", "dest"]].explode("dest").shape
```
```text
(314, 2)
```
```python title="polars"
dest.select("carrier", "dest").explode("dest").shape
```
```text
(314, 2)
```
:::

반대로 행을 리스트로 모으는 것은 `group_by(...).agg(pl.col(c))` 또는 `implode()`다.

## 5. 구조체: Struct

구조체는 이름 있는 필드 여러 개를 한 칸에 담는다. 한 행의 작은 딕셔너리라고 보면 된다. 직접 만들 일보다 **함수가 돌려주는 결과**로 만나는 일이 많다. `value_counts`, `extract_groups`, `split_exact`, `json_decode`가 구조체를 돌려준다.

### 5.1 펼치기: unnest

표현식 안에서 `value_counts`를 쓰면 값과 개수를 담은 구조체 열이 나온다. `unnest`로 필드를 열로 펼친다.

:::compare
```python title="pandas"
pdf["origin"].value_counts().reset_index()
```
```text
  origin   count
0    EWR  120835
1    JFK  111279
2    LGA  104662
```
```python title="polars"
df.select(pl.col("origin").value_counts(sort=True)).unnest("origin")
```
```text
shape: (3, 2)
┌────────┬────────┐
│ origin ┆ count  │
│ ---    ┆ ---    │
│ str    ┆ u32    │
╞════════╪════════╡
│ EWR    ┆ 120835 │
│ JFK    ┆ 111279 │
│ LGA    ┆ 104662 │
└────────┴────────┘
```
:::

필드 하나만 꺼낼 때는 `struct.field("이름")`이다.

리스트를 펴는 `explode`는 행을 늘리고, 구조체를 펴는 `unnest`는 열을 늘린다.

![explode는 리스트의 원소 수만큼 행을 늘리고, unnest는 구조체의 필드 수만큼 열을 늘린다](./figures/fig-pl-explode-unnest.svg)

### 5.2 여러 열을 하나로 묶기

`pl.struct`로 여러 열을 묶으면 "여러 열을 한 덩어리로" 다루는 연산을 할 수 있다. 출발지-도착지 쌍을 키로 고유값 수를 세는 예다.

:::compare
```python title="pandas"
len(pdf[["origin", "dest"]].drop_duplicates())
```
```text
224
```
```python title="polars"
df.select(pl.struct("origin", "dest").n_unique()).item()
```
```text
224
```
:::

`pl.struct`는 7편의 사용자 함수에서 여러 열을 함수 하나에 넘길 때도 쓴다.

### 5.3 JSON

API 응답처럼 JSON 문자열이 들어 있는 열은 `str.json_decode`로 구조체로 바꾼 뒤 펼친다. pandas의 `pd.json_normalize`에 해당한다.

:::compare
```python title="pandas"
import json

raw = pd.Series(['{"id": 1, "tag": {"a": "x"}}',
                 '{"id": 2, "tag": {"a": "y"}}'])
pd.json_normalize(raw.map(json.loads).tolist())
```
```text
   id tag.a
0   1     x
1   2     y
```
```python title="polars"
raw = pl.Series("raw", ['{"id": 1, "tag": {"a": "x"}}',
                        '{"id": 2, "tag": {"a": "y"}}'])
(raw.str.json_decode(
    pl.Struct({"id": pl.Int64, "tag": pl.Struct({"a": pl.String})}))
 .struct.unnest()
 .unnest("tag"))
```
```text
shape: (2, 2)
┌─────┬─────┐
│ id  ┆ a   │
│ --- ┆ --- │
│ i64 ┆ str │
╞═════╪═════╡
│ 1   ┆ x   │
│ 2   ┆ y   │
└─────┴─────┘
```
:::

`json_decode`에 자료형을 주지 않으면 앞부분을 보고 추론한다. 구조가 일정하면 명시하는 편이 빠르고 안전하다. 반대로 구조체를 JSON 문자열로 만드는 것은 `struct.json_encode()`다.

## 6. 고정 길이 배열: Array

`pl.Array(pl.Float64, 3)`은 길이가 모두 같은 리스트다. 임베딩 벡터나 좌표처럼 길이가 정해진 값을 담는다. 길이가 고정이라 메모리 배치가 단순하고 NumPy 2차원 배열로 바로 바뀐다. `.arr` 네임스페이스에 `sum`, `max`, `get`, `contains` 등이 있다.

```python
v = pl.DataFrame({"emb": [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]},
                 schema={"emb": pl.Array(pl.Float64, 3)})
print(v.select(pl.col("emb").arr.sum()))
v["emb"].to_numpy().shape
```
```text
shape: (2, 1)
┌─────┐
│ emb │
│ --- │
│ f64 │
╞═════╡
│ 0.6 │
│ 1.5 │
└─────┘
(2, 3)
```

## 정리

- 문자열은 `.str`, 날짜는 `.dt`로 pandas와 거의 같다. 이름이 바뀐 것(`upper`→`to_uppercase`, `len`→`len_chars`, `strip`→`strip_chars`, `findall`→`extract_all`)만 익히면 된다.
- **`str.replace`는 polars에서 첫 번째만 바꾼다.** 모두 바꾸려면 `replace_all`.
- **`dt.weekday()`는 월요일이 1이다.** pandas는 0.
- 순서 있는 범주는 `pl.Enum`, 메모리 절약용 범주는 `pl.Categorical`.
- 날짜 만들기는 `pl.date`, `pl.datetime`(표현식을 받는다), 내림은 `dt.truncate("1w")`, 달력 더하기는 `dt.offset_by("1mo")`, 간격은 `dt.total_minutes()`, 시간대는 `replace_time_zone`/`convert_time_zone`.
- 리스트(`.list`)와 구조체(`.struct`, `unnest`)는 정식 자료형이다. `apply` 대신 `list.eval(pl.element()...)`로 빠르게 계산하고, `explode`로 펼친다. JSON은 `str.json_decode` 후 `unnest`.

## 참고자료

- [Polars 사용자 가이드: Strings](https://docs.pola.rs/user-guide/expressions/strings/)
- [Polars 사용자 가이드: Categorical data and enums](https://docs.pola.rs/user-guide/expressions/categorical-data-and-enums/)
- [Polars 사용자 가이드: Time series](https://docs.pola.rs/user-guide/transformations/time-series/parsing/)
- [Polars 사용자 가이드: Lists and arrays](https://docs.pola.rs/user-guide/expressions/lists-and-arrays/)
- [Polars 사용자 가이드: Structs](https://docs.pola.rs/user-guide/expressions/structs/)
