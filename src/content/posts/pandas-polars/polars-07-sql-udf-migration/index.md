---
title: 'polars 실전: SQL, 사용자 함수, 다른 도구와 함께 쓰기, 옮겨 갈 때 주의점'
published: 2026-12-09
draft: false
description: 'polars에서 SQL로 질의하는 법(df.sql, SQLContext, DuckDB), 표현식으로 안 되는 계산을 위한 map_elements·map_batches와 사용자 네임스페이스, scikit-learn·시각화와 함께 쓰는 법을 정리하고, pandas 코드를 옮길 때 결과가 달라지는 지점과 pandas→polars 대응표를 모았다.'
series: 'pandas에서 polars로'
seriesOrder: 7
tags: ['데이터 전처리', 'Python']
---

앞의 글들로 polars의 핵심 기능은 거의 다 다뤘다. 이 글은 실제로 쓰다 보면 필요한 나머지를 모은다. SQL로 질의하기, 표현식으로 안 되는 계산을 파이썬 함수로 하기, scikit-learn이나 시각화 도구에 넘기기, 그리고 pandas 코드를 옮길 때 **에러 없이 결과만 달라지는** 지점들이다. 마지막에 pandas → polars 대응표를 한곳에 모았다. pandas 쪽은 `pdf`, polars 쪽은 `df`다.

```python
import numpy as np
import pandas as pd
import polars as pl

pdf = pd.read_csv("flights.csv", parse_dates=["time_hour"])
df = pl.read_csv("flights.csv", try_parse_dates=True)
airlines = pl.read_csv("airlines.csv")
```

## 1. SQL로 질의하기

### 1.1 DataFrame 하나: df.sql

`df.sql()` 안에서 DataFrame 자신은 `self`라는 이름의 표다. pandas의 `query`보다 훨씬 넓게 SELECT 문 전체를 쓸 수 있다.

:::compare
```python title="pandas"
(pdf.groupby("origin")
    .agg(n=("flight", "size"), d=("dep_delay", "mean"))
    .reset_index())
```
```text
  origin       n          d
0    EWR  120835  15.107954
1    JFK  111279  12.112159
2    LGA  104662  10.346876
```
```python title="polars"
df.sql("""
    SELECT origin, COUNT(*) AS n, AVG(dep_delay) AS d
    FROM self
    GROUP BY origin
    ORDER BY origin
""")
```
```text
shape: (3, 3)
┌────────┬────────┬───────────┐
│ origin ┆ n      ┆ d         │
│ ---    ┆ ---    ┆ ---       │
│ str    ┆ i64    ┆ f64       │
╞════════╪════════╪═══════════╡
│ EWR    ┆ 120835 ┆ 15.107954 │
│ JFK    ┆ 111279 ┆ 12.112159 │
│ LGA    ┆ 104662 ┆ 10.346876 │
└────────┴────────┴───────────┘
```
:::

### 1.2 여러 표: SQLContext, pl.sql

표 여러 개를 이름으로 등록하면 조인도 SQL로 쓴다. `pl.sql()`은 지금 범위에 있는 DataFrame 변수 이름을 그대로 표 이름으로 쓰고, LazyFrame을 돌려준다.

```python
ctx = pl.SQLContext(flights=df, airlines=airlines, eager=True)
ctx.execute("""
    SELECT a.name, COUNT(*) AS n
    FROM flights f JOIN airlines a USING (carrier)
    GROUP BY a.name
    ORDER BY n DESC
    LIMIT 3
""")
```
```text
shape: (3, 2)
┌──────────────────────────┬───────┐
│ name                     ┆ n     │
│ ---                      ┆ ---   │
│ str                      ┆ i64   │
╞══════════════════════════╪═══════╡
│ United Air Lines Inc.    ┆ 58665 │
│ JetBlue Airways          ┆ 54635 │
│ ExpressJet Airlines Inc. ┆ 54173 │
└──────────────────────────┴───────┘
```

```python
pl.sql("SELECT COUNT(*) AS late FROM df WHERE dep_delay > 60").collect()
```
```text
shape: (1, 1)
┌───────┐
│ late  │
│ ---   │
│ i64   │
╞═══════╡
│ 26581 │
└───────┘
```

SQL은 내부에서 표현식과 같은 지연 실행 계획으로 바뀌므로 성능 차이가 없다. SQL과 표현식을 섞어도 된다. 집계는 SQL로, 그 뒤 처리는 메서드로 이어 쓰는 식이다.

### 1.3 DuckDB와 함께

SQL을 주로 쓴다면 [DuckDB](https://duckdb.org/)도 좋은 선택이다. DuckDB는 pandas와 polars DataFrame을 변수 이름으로 바로 질의하고, 결과를 `.pl()`이나 `.df()`로 받는다. 둘 다 Arrow로 주고받으므로 복사 비용이 적다.

```python
import duckdb

duckdb.sql("SELECT origin, count(*) AS n FROM pdf GROUP BY 1 ORDER BY 1").pl()
```
```text
shape: (3, 2)
┌────────┬────────┐
│ origin ┆ n      │
│ ---    ┆ ---    │
│ str    ┆ i64    │
╞════════╪════════╡
│ EWR    ┆ 120835 │
│ JFK    ┆ 111279 │
│ LGA    ┆ 104662 │
└────────┴────────┘
```

## 2. 표현식으로 안 되는 계산

표현식으로 쓸 수 있으면 항상 표현식이 빠르다(6편의 실험에서 수백 배). 그래도 외부 라이브러리 함수를 불러야 하는 등 어쩔 수 없을 때가 있다.

| 방법 | 함수가 받는 것 | pandas에서 비슷한 것 | 속도 |
|---|---|---|---|
| `map_elements(f)` | 값 하나 | `Series.apply(f)`, `map(f)` | 느리다 |
| `map_batches(f)` | Series 전체 | `f(s)` (벡터 함수) | 빠르다 |
| NumPy 유니버설 함수 | 표현식 | `np.log(s)` | 빠르다 |
| `pipe(f)` | DataFrame 전체 | `pipe(f)` | 함수에 따라 |

![map_elements는 값마다 함수를 부르고 map_batches는 열 전체를 넘겨 함수를 한 번만 부르는 것을 비교한 그림](./figures/fig-pl-map.svg)

### 2.1 값 하나씩: map_elements

반환 자료형(`return_dtype`)을 알려 주는 게 좋다. 안 주면 결과를 보고 추론하느라 느려지고, 지연 실행에서는 스키마를 알 수 없다.

:::compare
```python title="pandas"
def grade(x):
    return "A" if x < 0 else ("B" if x < 30 else "C")

pdf["dep_delay"].dropna().head(5).apply(grade).tolist()
```
```text
['B', 'B', 'B', 'A', 'A']
```
```python title="polars"
def grade(x):
    return "A" if x < 0 else ("B" if x < 30 else "C")

(df.select(pl.col("dep_delay").drop_nulls().head(5)
           .map_elements(grade, return_dtype=pl.String))
   .to_series().to_list())
```
```text
['B', 'B', 'B', 'A', 'A']
```
:::

이 예는 사실 `when-then-otherwise`나 `cut`으로 쓸 수 있으니 실제로는 그렇게 쓴다. `map_elements`는 기본으로 `null`을 건너뛴다(`skip_nulls=True`).

### 2.2 여러 열을 함수에 넘기기

pandas의 `apply(axis=1)`처럼 행 전체가 필요하면 `pl.struct`로 열을 묶어 넘긴다. 함수는 딕셔너리를 받는다.

:::compare
```python title="pandas"
pdf.head(3).apply(
    lambda r: f"{r['origin']}->{r['dest']}", axis=1).tolist()
```
```text
['EWR->IAH', 'LGA->IAH', 'JFK->MIA']
```
```python title="polars"
(df.head(3)
   .select(pl.struct("origin", "dest").map_elements(
       lambda r: f"{r['origin']}->{r['dest']}",
       return_dtype=pl.String))
   .to_series().to_list())
```
```text
['EWR->IAH', 'LGA->IAH', 'JFK->MIA']
```
:::

### 2.3 Series 통째로: map_batches와 NumPy

함수가 배열을 통째로 받을 수 있으면 `map_batches`를 쓴다. 함수를 한 번만 부르므로 빠르다. NumPy 유니버설 함수(`np.log`, `np.exp`, `np.sqrt` 등)는 표현식에 바로 쓸 수 있다.

```python
df.head(3).select(
    log1=pl.col("distance").map_batches(lambda s: np.log(s.to_numpy()),
                                        return_dtype=pl.Float64),
    log2=np.log(pl.col("distance")),
)
```
```text
shape: (3, 2)
┌──────────┬──────────┐
│ log1     ┆ log2     │
│ ---      ┆ ---      │
│ f64      ┆ f64      │
╞══════════╪══════════╡
│ 7.244228 ┆ 7.244228 │
│ 7.255591 ┆ 7.255591 │
│ 6.993015 ┆ 6.993015 │
└──────────┴──────────┘
```

주의할 점이 있다. `map_batches`는 그룹 컨텍스트(`group_by().agg`, `over`)에서도 **전체 열**을 한 번에 받는다. 그룹마다 함수를 부르려면 `agg` 안에서 `map_elements`를 쓴다.

### 2.4 자주 쓰는 함수를 표현식처럼: 네임스페이스 등록

팀에서 자주 쓰는 계산은 `str`, `dt`처럼 네임스페이스로 등록할 수 있다. pandas의 `register_series_accessor`와 같다.

```python
@pl.api.register_expr_namespace("units")
class Units:
    def __init__(self, expr: pl.Expr):
        self._expr = expr

    def mi_to_km(self) -> pl.Expr:
        return self._expr * 1.609344

df.select("distance", km=pl.col("distance").units.mi_to_km()).head(2)
```
```text
shape: (2, 2)
┌──────────┬─────────────┐
│ distance ┆ km          │
│ ---      ┆ ---         │
│ i64      ┆ f64         │
╞══════════╪═════════════╡
│ 1400     ┆ 2253.0816   │
│ 1416     ┆ 2278.831104 │
└──────────┴─────────────┘
```

DataFrame용은 `register_dataframe_namespace`, LazyFrame용은 `register_lazyframe_namespace`다.

## 3. 다른 도구와 함께 쓰기

### 3.1 변환

| 바꾸기 | 방법 |
|---|---|
| polars → pandas | `df.to_pandas()`, `use_pyarrow_extension_array=True` |
| pandas → polars | `pl.from_pandas(pdf)`, `pl.DataFrame(pdf)` |
| polars → NumPy | `df.to_numpy()`, `s.to_numpy()` |
| NumPy → polars | `pl.DataFrame(arr, schema=[...])`, `pl.Series(arr)` |
| polars ↔ Arrow | `df.to_arrow()`, `pl.from_arrow(tbl)` |
| 파이썬 객체 | `to_dicts()`, `to_dict(as_series=False)`, `rows()` |

### 3.2 scikit-learn

scikit-learn은 polars DataFrame을 입력으로 받는다. 열 이름도 기억한다(`feature_names_in_`). 변환기의 출력도 `set_output(transform="polars")`로 polars DataFrame으로 받을 수 있다.

```python
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import StandardScaler

X = df.select("distance", "air_time").drop_nulls()
sc = StandardScaler().set_output(transform="polars")
print(sc.fit_transform(X).head(2))

model = LinearRegression().fit(X.select("distance"), X["air_time"])
model.feature_names_in_, model.coef_.round(4)
```
```text
shape: (2, 2)
┌──────────┬──────────┐
│ distance ┆ air_time │
│ ---      ┆ ---      │
│ f64      ┆ f64      │
╞══════════╪══════════╡
│ 0.477816 ┆ 0.814548 │
│ 0.499558 ┆ 0.814548 │
└──────────┴──────────┘
(array(['distance'], dtype=object), array([0.1261]))
```

### 3.3 시각화

`df.plot`은 Altair를 써서 차트를 만든다(`pip install altair`). pandas의 `df.plot`이 matplotlib을 쓰는 것과 같은 자리다. matplotlib, seaborn에는 열을 `to_numpy()`로 넘기거나 `to_pandas()`로 바꿔 넘긴다.

:::compare
```python title="pandas"
(pdf.groupby("month")["dep_delay"].mean()
    .plot(kind="line"))
```
```python title="polars"
chart = (df.group_by("month")
           .agg(pl.col("dep_delay").mean())
           .sort("month")
           .plot.line(x="month", y="dep_delay"))
type(chart).__name__
```
```text
'Chart'
```
:::

## 4. 옮겨 갈 때 결과가 달라지는 곳

pandas 코드를 polars로 옮길 때 오류가 나는 곳은 금방 고친다. 위험한 것은 **오류 없이 결과만 달라지는** 곳이다. 시리즈에서 만난 것을 모았다.

| 상황 | pandas | polars | 편 |
|---|---|---|---|
| 정수 열에 결측 | `float64`로 바뀌고 `NaN` | 정수 유지, `null` | 1 |
| `NaN` | 결측으로 본다 | 숫자로 본다(평균이 `NaN`) | 1 |
| 부정 조건 `~(x > 1)` | 결측 행이 들어온다 | 결측 행이 빠진다 | 2 |
| 내림차순 정렬 | 결측이 뒤 | 결측이 앞(`nulls_last=True`) | 2 |
| `drop_duplicates`/`unique` 순서 | 원래 순서 | 보장 안 함(`maintain_order=True`) | 2 |
| `str.replace` | 모두 바꾼다 | 첫 번째만(`replace_all`) | 3 |
| `dt.weekday` | 월요일 0 | 월요일 1 | 3 |
| `groupby` 결과 순서 | 키 정렬 | 보장 안 함 | 4 |
| `quantile` | 선형 보간 | 가장 가까운 값(`"linear"`로 맞춤) | 4 |
| `nunique` / `n_unique` | 결측을 세지 않는다 | `null`도 하나로 센다 | 5 |
| 결측 키 조인 | 결측끼리 붙인다 | 붙이지 않는다(`nulls_equal=True`) | 5 |
| `join` 결과 순서 | 왼쪽 순서 | 보장 안 함(`maintain_order="left"`) | 5 |
| `count` | 결측 제외 | 결측 제외. 행 수는 `len` | 4 |

분위수와 고유값 수는 직접 확인해 두자.

:::compare
```python title="pandas"
s = pd.Series([1, 2, 3, 4, None])
s.quantile(0.25), s.nunique()
```
```text
(np.float64(1.75), 4)
```
```python title="polars"
s = pl.Series([1, 2, 3, 4, None])
s.quantile(0.25), s.quantile(0.25, "linear"), s.n_unique()
```
```text
(2.0, 1.75, 5)
```
:::

그 밖에 오류로 바로 드러나는 차이는 이렇다.

- 같은 `with_columns` 안에서 방금 만든 열을 쓸 수 없다(`ColumnNotFoundError`). 두 번 나눠 쓴다.
- `then`, `with_columns`에 문자열 상수를 그냥 쓰면 열 이름으로 읽는다. `pl.lit("...")`로 감싼다.
- 섞인 자료형은 오류다. `concat`도 스키마가 같아야 한다.
- CSV 자료형 추론은 앞 100행만 본다. 뒤에서 형식이 바뀌면 `infer_schema_length=None`이나 `schema_overrides`.
- `df["c"] = ...`, `inplace=True`, `loc`, `iloc`이 없다.

## 5. pandas → polars 대응표

### 5.1 읽기와 살펴보기

| pandas | polars |
|---|---|
| `pd.read_csv(f, usecols=, dtype=, parse_dates=)` | `pl.read_csv(f, columns=, schema_overrides=, try_parse_dates=True)` |
| `pd.read_parquet(f)` | `pl.read_parquet(f)`, `pl.scan_parquet(f)` |
| `pdf.to_parquet(f)` | `df.write_parquet(f)` |
| `pdf.info()` | `df.glimpse()`, `df.schema` |
| `pdf.describe()` | `df.describe()` |
| `pdf.isna().sum()` | `df.null_count()` |
| `pdf.memory_usage(deep=True)` | `df.estimated_size()` |
| `pdf.iloc[i]`, `pdf.loc[i, c]` | `df.row(i)`, `df.item(i, c)` |
| `pd.set_option(...)` | `pl.Config.set_...()` |

### 5.2 열과 행

| pandas | polars |
|---|---|
| `pdf[["a", "b"]]` | `df.select("a", "b")` |
| `pdf.filter(regex=)`, `select_dtypes()` | `df.select(pl.col("^...$"))`, `df.select(cs.numeric())` |
| `pdf.drop(columns=[...])` | `df.drop(...)` |
| `pdf.rename(columns={})` | `df.rename({})` |
| `pdf.assign(c=...)`, `pdf["c"] = ...` | `df.with_columns(c=...)` |
| `pdf[cond]`, `pdf.query()` | `df.filter(cond)`, `df.sql()` |
| `s.isin()`, `s.between()` | `pl.col().is_in()`, `is_between()` |
| `np.where`, `np.select` | `pl.when().then().otherwise()` |
| `s.map(dict)`, `s.replace(dict)` | `replace_strict(dict)`, `replace(dict)` |
| `pdf.sort_values(by, ascending=)` | `df.sort(by, descending=, nulls_last=)` |
| `pdf.nlargest(n, c)` | `df.top_k(n, by=c)` |
| `pdf.drop_duplicates()` | `df.unique(maintain_order=True)` |
| `fillna`, `ffill`, `dropna` | `fill_null`, `forward_fill`, `drop_nulls` |
| `combine_first` | `pl.coalesce` |
| `astype` | `cast` |
| `pdf.sum(axis=1)` | `pl.sum_horizontal(...)` |
| `apply(f)`, `apply(f, axis=1)` | `map_elements(f)`, `pl.struct(...).map_elements(f)` |

### 5.3 자료형별

| pandas | polars |
|---|---|
| `.str.upper()`, `.str.len()`, `.str.strip()` | `.str.to_uppercase()`, `.str.len_chars()`, `.str.strip_chars()` |
| `.str.replace()` | `.str.replace_all()` |
| `.str.extract()`, `.str.findall()` | `.str.extract()`, `.str.extract_all()`, `.str.extract_groups()` |
| `.str.split(expand=True)` | `.str.split_exact(...).struct.unnest()` |
| `pd.to_datetime(s, format=)` | `.str.to_datetime(format)`, `.str.to_date(format)` |
| `pd.to_datetime(DataFrame)` | `pl.datetime(y, m, d, h, mi)` |
| `.dt.floor()`, `.dt.to_period()` | `.dt.truncate()` |
| `+ pd.DateOffset(months=1)` | `.dt.offset_by("1mo")` |
| `.dt.tz_localize()`, `.dt.tz_convert()` | `.dt.replace_time_zone()`, `.dt.convert_time_zone()` |
| `pd.date_range()` | `pl.date_range()`, `pl.datetime_range()` |
| `CategoricalDtype(ordered=True)` | `pl.Enum([...])` |
| `explode` | `explode` |
| `pd.json_normalize` | `.str.json_decode()`, `unnest()` |

### 5.4 집계, 윈도우, 결합, 재구성

| pandas | polars |
|---|---|
| `groupby(k).agg(x=("c", "mean"))` | `group_by(k).agg(x=pl.col("c").mean())` |
| `groupby(k).size()` | `group_by(k).len()` |
| `groupby(k).apply(f)` | `agg(...)` 안에서 `filter`, `sort_by`, `top_k_by` |
| `groupby(k)[c].transform(f)` | `pl.col(c).f().over(k)` |
| `groupby(k)[c].cumsum()` | `pl.col(c).cum_sum().over(k, order_by=)` |
| `shift`, `diff`, `pct_change`, `rank` | `shift`, `diff`, `pct_change`, `rank` |
| `rolling(n).mean()` | `rolling_mean(n)` |
| `rolling("7D")` | `df.rolling(t, period="7d")` |
| `resample("W")` | `group_by_dynamic(t, every="1w")` |
| `merge(how="outer")` | `join(how="full", coalesce=True)` |
| `isin`으로 거르기 | `join(how="semi")`, `join(how="anti")` |
| `merge_asof` | `join_asof` |
| `pd.concat(axis=0)` | `pl.concat()`, `how="diagonal"` |
| `pd.concat(axis=1)` | `pl.concat(how="horizontal")` |
| `pivot_table` | `pivot(on=, index=, values=, aggregate_function=)` |
| `melt` | `unpivot(on=, index=)` |
| `pd.crosstab` | `group_by().len().pivot()` |

## 정리

- `df.sql()`, `pl.SQLContext`, `pl.sql()`로 SQL을 쓸 수 있고 성능은 표현식과 같다. DuckDB는 pandas와 polars DataFrame을 모두 바로 질의한다.
- 표현식으로 안 되는 계산은 `map_batches`(Series 통째로)가 먼저, `map_elements`(값 하나씩)는 마지막 수단이다. 여러 열은 `pl.struct`로 묶어 넘기고, `return_dtype`을 꼭 준다.
- scikit-learn은 polars를 그대로 받고 `set_output(transform="polars")`로 돌려준다. `df.plot`은 Altair 차트를 만든다.
- 옮길 때는 오류 없이 결과가 달라지는 곳(결측의 뜻, 정렬과 그룹 순서, `str.replace`, `weekday`, `quantile`, `n_unique`, 결측 키 조인)을 먼저 확인한다.

## 참고자료

- [Polars 사용자 가이드: SQL](https://docs.pola.rs/user-guide/sql/intro/)
- [Polars 사용자 가이드: User-defined Python functions](https://docs.pola.rs/user-guide/expressions/user-defined-python-functions/)
- [Polars 사용자 가이드: Coming from Pandas](https://docs.pola.rs/user-guide/migration/pandas/)
- [Polars API 문서: Extending the API](https://docs.pola.rs/api/python/stable/reference/api.html)
- [DuckDB 문서: Polars](https://duckdb.org/docs/stable/guides/python/polars)
- [scikit-learn: set_output API](https://scikit-learn.org/stable/auto_examples/miscellaneous/plot_set_output.html)
