---
title: '데이터 타입 비교: R, Python, SQL, SAS는 같은 값을 어떻게 저장하는가'
published: 2026-12-09
draft: false
description: 'R의 원자 벡터와 factor, Python과 NumPy·pandas의 dtype, SQL(DuckDB·SQLite)의 열 타입, SAS의 숫자형·문자형 두 가지를 정수·실수·문자·논리·날짜·범주·결측 기준으로 나란히 놓고, 언어 사이에서 데이터를 옮길 때 생기는 문제를 직접 실행한 출력과 함께 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 11
tags: ['데이터 전처리', 'R', 'Python', 'SQL', 'SAS']
---

같은 CSV를 R, Python, SQL, SAS로 읽어도 결과가 똑같지 않다. 지역 코드 `00123`이 숫자 `123`이 되기도 하고, 결측이 있는 정수 열이 실수 열로 바뀌기도 하고, 날짜가 `24449` 같은 숫자로 보이기도 한다. 모두 **언어마다 값을 담는 타입이 다르기 때문**이다. 이 글은 내가 쓰는 네 언어의 데이터 타입을 같은 축(정수, 실수, 문자, 논리, 날짜, 범주, 결측)으로 정리하고, 언어 사이에서 데이터를 옮길 때 무엇을 확인해야 하는지 적는다.

출력은 macOS에서 R 4.6.2, Python 3.13(NumPy 2.5.5, pandas 3.1.2), DuckDB 2.0.1, SQLite 3.54로 실행한 결과다. SAS는 실행 환경이 없어 코드와 SAS 문서의 규칙만 적고, 숫자는 같은 계산을 R로 확인한 값을 쓴다.

## 1. 타입을 보는 공통 축

언어는 달라도 데이터 분석에서 다루는 값의 종류는 거의 같다.

| 값의 종류 | 예 | 따져 볼 것 |
|---|---|---|
| 정수 | 인원 수, 연도 | 몇 비트인가, 넘치면 어떻게 되나 |
| 실수 | 금액 평균, 비율 | 이진 부동소수점인가, 정확한 십진수인가 |
| 문자 | 이름, 코드 | 길이가 고정인가, 앞자리 0이 남는가 |
| 논리 | 참/거짓 | 별도 타입이 있나, 0/1로 대신하나 |
| 날짜·일시 | 가입일, 거래 시각 | 내부에서는 어떤 숫자이고 기준일은 언제인가 |
| 범주 | 지역, 성별 | 문자로 두나, 정수 코드와 이름표로 두나 |
| 결측 | 응답 없음 | 표시가 몇 가지이고, 비교·연산에서 어떻게 동작하나 |

여기에 언어의 성격이 하나 더 붙는다. **R은 모든 값이 벡터**이고, Python은 값 하나하나가 객체이며 표 계산은 NumPy·pandas가 따로 맡는다. **SQL은 열마다 타입이 정해진 표**를 다루고, **SAS는 데이터셋의 변수가 숫자형 아니면 문자형** 두 가지뿐이다.

## 2. R

### 2.1 원자 벡터 여섯 가지

R에는 스칼라가 없다. `1`도 길이 1인 벡터다. 한 벡터의 원소는 모두 같은 타입이고, 그 타입은 여섯 가지 중 하나다.

```r
x <- list(TRUE, 1L, 1, "1", 1i, as.raw(1))
for (v in x) cat(sprintf("%-10s %-10s %-10s\n", deparse(v), typeof(v), class(v)))
```

```text
TRUE       logical    logical
1L         integer    integer
1          double     numeric
"1"        character  character
0+1i       complex    complex
as.raw(0x01) raw        raw
```

- `typeof()`는 메모리에 저장된 실제 타입, `class()`는 함수가 보고 동작을 정하는 이름표다. 분석에서는 `str()`로 둘을 한꺼번에 본다.
- **숫자 리터럴 `1`은 정수가 아니라 double이다.** 정수를 쓰려면 `1L`처럼 `L`을 붙인다. `read.csv()`처럼 자료를 읽는 함수는 소수점이 없는 열을 integer로 읽는다.
- complex와 raw는 분석에서 거의 쓰지 않는다.

### 2.2 섞으면 더 넓은 타입으로 바뀐다

`c()`로 다른 타입을 섞으면 오류 없이 **logical < integer < double < complex < character** 순서에서 더 넓은 쪽으로 바뀐다.

```r
c(1L, 2.5)
c(TRUE, 2L)
c(1, "a")
```

```text
[1] 1.0 2.5
[1] 1 2
[1] "1" "a"
```

숫자 열에 문자 하나가 섞여 있으면 열 전체가 character가 되는 이유다.

### 2.3 integer는 32비트, double은 2^53까지 정확

R의 integer는 32비트다. 최댓값을 넘으면 경고와 함께 `NA`가 된다.

```r
.Machine$integer.max
.Machine$integer.max + 1L
```

```text
[1] 2147483647
[1] NA
경고메시지(들):
.Machine$integer.max + 1L에서: 정수형 오버플로우에 의하여 생성된 NA입니다
```

약 21억이라 주민 수나 거래 건수에는 충분하지만, 원 단위 매출 합계나 64비트 ID에는 모자란다. 이런 값은 double로 둔다. double은 IEEE 754 배정밀도라 **2^53(약 9×10^15)까지의 정수는 정확**하고, 그 위에서는 이웃한 정수를 구분하지 못한다. 18자리 카드번호·주문번호 같은 ID는 숫자가 아니라 **문자로** 읽어야 한다.

```r
2^53 == 2^53 + 1
typeof(5 / 2); 5L %/% 2L
```

```text
[1] TRUE
[1] "double"
[1] 2
```

나눗셈 `/`는 항상 double을 돌려주고, 몫은 `%/%`로 구한다.

### 2.4 결측: NA, NaN, NULL

| 값 | 뜻 | 길이 |
|---|---|---|
| `NA` | 값이 있어야 하는데 모른다 | 1 |
| `NaN` | 계산 결과가 숫자가 아니다(`0/0`) | 1 |
| `NULL` | 값 자체가 없다(빈 객체) | 0 |

`NA`도 타입이 있다. 그냥 `NA`는 logical이고, `NA_integer_`, `NA_real_`, `NA_character_`가 따로 있다. 벡터에 넣으면 그 벡터의 타입을 따른다.

```r
typeof(NA); typeof(c(1L, NA))
NA > 1; NA & FALSE; NA | TRUE
is.na(NaN); is.nan(NA)
length(NULL); length(NA)
```

```text
[1] "logical"
[1] "integer"
[1] NA
[1] FALSE
[1] TRUE
[1] TRUE
[1] FALSE
[1] 0
[1] 1
```

`NA`는 "모른다"이므로 `NA > 1`도 모른다. 반면 `NA & FALSE`는 `NA`가 무엇이든 `FALSE`라서 답이 정해진다. SQL의 NULL과 같은 3값 논리다. `is.na()`는 `NaN`도 결측으로 잡는다.

### 2.5 factor, Date, POSIXct는 숫자에 속성을 붙인 것

범주와 날짜는 원자 타입이 아니라 **숫자 벡터에 속성(attribute)을 붙인 클래스**다.

```r
f <- factor(c("서울", "부산", "서울"))
typeof(f); levels(f); as.integer(f)
d <- as.Date("2026-12-09"); typeof(d); unclass(d)
t <- as.POSIXct("2026-12-09 09:00:00", tz = "Asia/Seoul"); unclass(t)
```

```text
[1] "integer"
[1] "부산" "서울"
[1] 2 1 2
[1] "double"
[1] 20796
[1] 1796774400
attr(,"tzone")
[1] "Asia/Seoul"
```

| 클래스 | 실제 저장 | 붙은 속성 |
|---|---|---|
| factor | 정수 코드(1부터) | `levels`(이름표) |
| Date | double, 1970-01-01부터 지난 **일수** | `class` |
| POSIXct | double, 1970-01-01 00:00 UTC부터 지난 **초** | `tzone`(표시할 시간대) |

factor는 숫자처럼 생긴 범주에서 자주 실수한다. `as.numeric()`은 이름표가 아니라 내부 코드를 돌려준다.

```r
as.numeric(factor(c("10", "20", "10")))
```

```text
[1] 1 2 1
```

원래 숫자가 필요하면 `as.numeric(as.character(f))`로 문자를 거쳐 바꾼다.

### 2.6 담는 그릇

| 구조 | 원소 타입 | 차원 |
|---|---|---|
| 원자 벡터 | 모두 같음 | 1 |
| 행렬(matrix) | 모두 같음 | 2 |
| 리스트(list) | 제각각 가능 | 1 |
| 데이터프레임 | 열 안에서는 같음, 열끼리는 다름 | 2 |

데이터프레임은 **길이가 같은 벡터를 열로 모은 리스트**다. 그래서 열마다 타입이 하나씩 있다.

## 3. Python

### 3.1 기본 타입

```python
for v in [True, 1, 1.0, "1", 1j, b"1", None]:
    print(repr(v), type(v).__name__)
```

```text
True bool
1 int
1.0 float
'1' str
1j complex
b'1' bytes
None NoneType
```

R과 다른 점이 세 가지다.

1. **`int`는 크기 제한이 없다.** 필요한 만큼 자릿수를 늘린다.
2. **`bool`은 `int`의 하위 클래스다.** `True + True`가 `2`다. 그래서 `sum(조건 리스트)`로 개수를 센다.
3. **결측은 `None` 하나**이고, 이것은 "값 없음"을 뜻하는 객체다. 숫자 계산에 넣으면 오류가 난다.

```python
print(2**63, 2**100)
print(isinstance(True, int), True + True)
print(5/2, 5//2, -5//2, int(-2.5))
```

```text
9223372036854775808 1267650600228229401496703205376
True 2
2.5 2 -3 -2
```

`//`는 몫을 **아래쪽으로 내림**한 값이라 `-5//2`는 `-3`이다. `int()`는 0 쪽으로 자르므로 `-2`다. 음수가 섞인 계산에서 둘을 섞어 쓰면 결과가 갈린다.

`float`는 R의 double과 같은 IEEE 754 배정밀도다. 0.1을 이진수로 정확히 나타낼 수 없는 것도 같다. 정확한 십진 계산이 필요하면 `decimal.Decimal`을 문자열로 만들어 쓴다.

```python
from decimal import Decimal
print(0.1 + 0.2 == 0.3, 0.1 + 0.2, Decimal("0.1") + Decimal("0.2"))
```

```text
False 0.30000000000000004 0.3
```

그릇은 `list`(순서 있음, 수정 가능), `tuple`(순서 있음, 수정 불가), `dict`(키-값), `set`(중복 없음)이다. 리스트는 원소 타입이 제각각이어도 된다. 대신 원소 하나하나가 객체라 큰 수치 계산에는 느리다. 그래서 NumPy가 있다.

### 3.2 NumPy: 고정 크기 dtype

NumPy 배열은 **모든 원소가 같은 dtype**이고 메모리에 연속으로 놓인다. R의 원자 벡터와 같은 생각이다. 대신 Python `int`와 달리 크기가 고정이다.

```python
import numpy as np
a = np.array([2**62], dtype=np.int64)
print(a * 2, a * 4)
print(np.array([1, 2.5]).dtype, np.array([1, "a"]).dtype)
```

```text
[-9223372036854775808] [0]
float64 <U21
```

**int64 배열이 넘치면 경고 없이 값이 돈다.** R은 `NA`와 경고를 내고, 뒤에 볼 DuckDB는 오류를 낸다. NumPy만 조용히 틀린 값을 낸다. 섞인 값은 R처럼 넓은 쪽으로 바뀌는데, 숫자와 문자를 섞으면 `<U21`(유니코드 21자 고정 길이 문자열)이 된다.

### 3.3 pandas: 결측이 dtype을 바꾼다

pandas의 열은 NumPy 배열 또는 그것을 확장한 배열이다. 기본 정수 dtype `int64`는 결측을 담을 자리가 없어서, **정수 열에 결측이 하나라도 있으면 `float64`로 바뀌고 결측은 `NaN`이 된다.** 대문자로 시작하는 `Int64`(nullable 정수)를 쓰면 정수를 유지하고 결측은 `pd.NA`가 된다.

```python
import pandas as pd
print(pd.Series([1, 2, None]).dtype, pd.Series([1, 2, None]).tolist())
s2 = pd.Series([1, 2, None], dtype="Int64")
print(s2.dtype, s2.tolist())
print(pd.Series(["a", None]).dtype)
```

```text
float64 [1.0, 2.0, nan]
Int64 [1, 2, <NA>]
str
```

pandas 3.0부터 문자열 열의 기본 dtype은 `object`가 아니라 `str`이다. pandas 2.x 이전 코드나 글에서 문자열 열이 `object`로 나오는 것은 이 때문이다.

CSV를 그냥 읽으면 R의 `read.csv()`와 같은 일이 생긴다.

```python
import io
csv = "code,amt,dt,region\n00123,1000,2026-12-01,서울\n04501,,2026-12-09,부산\n"
df = pd.read_csv(io.StringIO(csv))
print(df.dtypes); print(df)
```

```text
code        int64
amt       float64
dt            str
region        str
dtype: object
   code     amt          dt region
0   123  1000.0  2026-12-01     서울
1  4501     NaN  2026-12-09     부산
```

코드의 앞자리 0이 사라지고, 결측이 있는 금액은 실수가 되고, 날짜는 문자열로 남는다. 읽을 때 타입을 정해 주면 모두 해결된다.

```python
df2 = pd.read_csv(io.StringIO(csv),
                  dtype={"code": "string", "amt": "Int64", "region": "category"},
                  parse_dates=["dt"])
print(df2.dtypes); print(df2)
print(df2["region"].cat.categories.tolist(), df2["region"].cat.codes.tolist())
```

```text
code              string
amt                Int64
dt        datetime64[us]
region          category
dtype: object
    code   amt         dt region
0  00123  1000 2026-12-01     서울
1  04501  <NA> 2026-12-09     부산
['부산', '서울'] [1, 0]
```

`category`는 R의 factor와 같은 구조(정수 코드 + 범주 목록)이고, 코드는 0부터 센다. `datetime64[us]`는 1970-01-01부터 지난 **마이크로초**를 int64로 저장한다. 괄호 안은 해상도로 `s`, `ms`, `us`, `ns`가 있고, pandas 3은 문자열에서 읽은 날짜를 `us`로 둔다.

pandas의 결측 표시는 dtype에 따라 여럿이다.

| 표시 | 쓰이는 dtype | `== 자기 자신` |
|---|---|---|
| `NaN` | `float64`, 기본 `str` | `False` |
| `NaT` | `datetime64` | `False` |
| `pd.NA` | `Int64`, `boolean`, `string` | `<NA>` |
| `None` | `object` | `True` |

```python
print(np.nan == np.nan, pd.NA == 1, None == None)
```

```text
False <NA> True
```

어느 경우든 결측 확인은 `==`가 아니라 `isna()`로 한다.

## 4. SQL

SQL은 표준이 있지만 데이터베이스마다 타입 이름과 동작이 조금씩 다르다. 여기서는 로컬 분석에 쓰는 **DuckDB**를 기준으로 하고, 동작이 크게 다른 **SQLite**를 비교로 든다.

### 4.1 주요 열 타입

| 분류 | DuckDB 타입 | 비고 |
|---|---|---|
| 정수 | `SMALLINT`, `INTEGER`, `BIGINT`, `HUGEINT` | 16, 32, 64, 128비트 |
| 실수 | `FLOAT`, `DOUBLE` | 32, 64비트 부동소수점 |
| 고정소수점 | `DECIMAL(p, s)` | 전체 p자리, 소수 s자리. 금액에 쓴다 |
| 문자 | `VARCHAR` | 길이 제한 없음. `VARCHAR(n)`의 n은 검사하지 않는다 |
| 논리 | `BOOLEAN` | `true`, `false`, `NULL` |
| 날짜·시각 | `DATE`, `TIME`, `TIMESTAMP`, `TIMESTAMPTZ`, `INTERVAL` | |
| 범주 | `ENUM` | 값 목록을 미리 정한 문자열 |
| 중첩 | `LIST`, `STRUCT`, `MAP` | 한 칸에 여러 값 |

리터럴의 타입은 `typeof()`로 확인한다.

```sql
SELECT typeof(1), typeof(3000000000), typeof(1.5), typeof('x'),
       typeof(DATE '2026-12-09'), typeof(true), typeof(NULL);
```

```text
│ INTEGER │ BIGINT  │ DECIMAL(2,1) │ VARCHAR │ DATE    │ BOOLEAN │ "NULL"  │
```

**DuckDB에서 `1.5` 같은 소수 리터럴은 `DOUBLE`이 아니라 `DECIMAL`이다.** 그래서 R, Python과 달리 `0.1 + 0.2`가 정확히 `0.3`이다. `DOUBLE`로 바꾸면 같은 오차가 나온다.

```sql
SELECT 5/2, 5//2, 0.1 + 0.2, 0.1::DOUBLE + 0.2::DOUBLE;
```

```text
┌────────┬───────┬──────────────┬─────────────────────┐
│ double │ int32 │ decimal(3,1) │       double        │
├────────┼───────┼──────────────┼─────────────────────┤
│    2.5 │     2 │          0.3 │ 0.30000000000000004 │
└────────┴───────┴──────────────┴─────────────────────┘
```

정수끼리의 나눗셈은 데이터베이스마다 다르다. DuckDB의 `/`는 실수를 돌려주고 몫은 `//`로 구한다. **PostgreSQL, SQL Server, SQLite에서는 `5/2`가 `2`다.** 비율을 구하는 쿼리를 다른 데이터베이스로 옮기면 0이 쏟아지는 원인이 된다. 한쪽을 `5.0`이나 `CAST(x AS DOUBLE)`로 바꿔 두면 어디서나 같다.

### 4.2 NULL과 3값 논리

SQL의 결측은 `NULL` 하나이고, 비교 결과도 `NULL`이 된다.

```sql
SELECT NULL = NULL, NULL IS NULL, NULL AND false, NULL OR true, 1 + NULL;
SELECT avg(x), count(x), count(*) FROM (VALUES (1), (NULL), (3)) t(x);
```

```text
│ NULL    │ true    │ false   │ true    │  NULL │
│    2.0 │     2 │     3 │
```

- 결측 확인은 `= NULL`이 아니라 `IS NULL`이다. `WHERE x = NULL`은 행을 하나도 돌려주지 않는다.
- `avg`, `sum`, `count(x)` 같은 집계 함수는 NULL을 빼고 계산한다. `count(*)`만 행 수를 센다. R의 `mean(x)`가 `NA`를 돌려주고 `na.rm = TRUE`를 붙여야 하는 것과 반대다.
- `WHERE x <> 'A'`도 `x`가 NULL인 행은 빠진다. NULL까지 남기려면 `x IS DISTINCT FROM 'A'`를 쓴다.

### 4.3 변환과 넘침은 오류로 멈춘다

```sql
SELECT TRY_CAST('abc' AS INTEGER), CAST('00123' AS INTEGER);
SELECT CAST('abc' AS INTEGER);
SELECT CAST(2147483647 AS INTEGER) + 1::INTEGER;
```

```text
│  NULL │   123 │
Conversion Error: Could not convert string 'abc' to INT32
Out of Range Error: Overflow in addition of INT32 (2147483647 + 1)!
```

`CAST`는 바꿀 수 없으면 쿼리 전체를 멈추고, `TRY_CAST`는 그 칸만 NULL로 둔다. 정수 넘침도 오류다. 같은 상황에서 R은 경고와 `NA`, NumPy는 조용히 틀린 값을 낸다.

CSV를 읽을 때 DuckDB는 앞부분을 표본으로 열 타입을 추측한다. 앞자리 0이 있는 숫자는 문자로 남긴다.

```sql
DESCRIBE SELECT * FROM 'x.csv';   -- code,amt,dt / 00123,1000,2026-12-01
```

```text
│ code        │ VARCHAR     │
│ amt         │ BIGINT      │
│ dt          │ DATE        │
```

### 4.4 SQLite는 값마다 타입이 있다

SQLite는 열이 아니라 **값에 타입이 붙는다.** 열에 적은 `INTEGER`, `TEXT`는 "되도록 이 타입으로 바꿔 저장하라"는 선호(type affinity)일 뿐이라, 바꿀 수 없는 값도 그대로 들어간다.

```sql
CREATE TABLE t(n INTEGER, s TEXT);
INSERT INTO t VALUES ('abc', 123), ('42', 7);
SELECT n, typeof(n), s, typeof(s) FROM t;
```

```text
abc|text|123|text
42|integer|7|text
```

`'42'`는 정수로 바뀌어 저장되지만 `'abc'`는 문자 그대로 `INTEGER` 열에 들어간다. 테이블을 `STRICT`로 만들면 다른 데이터베이스처럼 거부한다. 또 SQLite에는 날짜와 논리 타입이 없다. 날짜는 `'2026-12-09'` 같은 문자열이나 숫자로, 논리값은 0과 1로 저장한다.

## 5. SAS

### 5.1 타입은 숫자형과 문자형 두 가지

SAS 데이터셋의 변수는 **숫자형(numeric) 아니면 문자형(character)** 이다. 정수, 날짜, 논리값을 위한 타입이 따로 없고 모두 숫자형으로 저장한다. 타입과 길이는 `PROC CONTENTS`의 `Type`(`Num`/`Char`)과 `Len` 열에서 확인하고, 데이터 스텝 안에서는 `VTYPE()` 함수로 본다.

| | 숫자형 | 문자형 |
|---|---|---|
| 저장 | 부동소수점(Windows·Unix에서 IEEE 754 배정밀도) | 고정 길이 바이트 |
| 길이 | 기본 8바이트, 3~8로 줄일 수 있음 | 1~32,767바이트 |
| 결측 | `.`, 특수 결측 `.A`~`.Z`, `._` | 공백 |

숫자형 길이를 8보다 줄이면 저장 공간은 줄지만 정밀도가 떨어진다. Windows·Unix에서 정확히 담을 수 있는 정수는 길이 8이면 2^53까지, 길이 4면 2,097,152까지, 길이 3이면 8,192까지다. 소수가 있는 값은 8바이트로 둔다.

### 5.2 문자형 길이는 처음 만날 때 정해진다

문자형 변수의 길이는 데이터 스텝을 컴파일할 때 **그 변수가 처음 나오는 문장**으로 정해진다. 이후 더 긴 값을 넣으면 잘린다.

```sas
data grade;
  set scores;
  if score >= 90 then level = 'High';
  else level = 'Medium';      /* level 길이는 4로 정해져 'Medi'가 된다 */
run;
```

`LENGTH` 문으로 길이를 먼저 정해 둔다.

```sas
data grade;
  length level $ 6;
  set scores;
  if score >= 90 then level = 'High';
  else level = 'Medium';
run;
```

비교할 때는 뒤쪽 공백을 무시한다. `'A' = 'A   '`가 참이다.

### 5.3 결측은 가장 작은 숫자로 취급된다

SAS에서 숫자형 결측은 **어떤 음수보다도 작은 값**으로 정렬·비교된다. 순서는 `._` < `.` < `.A` < … < `.Z` < 음수 < 0 < 양수다.

```sas
data neg;
  set sales;
  if amt < 0 then flag = 1;   /* amt가 결측인 행도 flag = 1이 된다 */
run;
```

결측을 빼려면 조건을 명시한다.

```sas
if not missing(amt) and amt < 0 then flag = 1;
```

R의 `NA < 0`은 `NA`, SQL의 `NULL < 0`은 NULL이라 조건에 걸리지 않는 것과 정반대다. 특수 결측 `.A`~`.Z`는 설문에서 "모름", "응답 거부"처럼 결측의 이유를 나눠 적을 때 쓴다.

### 5.4 날짜는 1960년 1월 1일부터의 일수

날짜는 1960-01-01부터 지난 **일수**, 일시는 1960-01-01 00:00:00부터 지난 **초**, 시각은 자정부터 지난 초를 숫자형으로 저장한다. 사람이 읽는 모양은 **형식(format)** 이 정한다.

```sas
data _null_;
  d = '09DEC2026'd;
  put d= / d= date9. / d= yymmdd10.;
run;
```

로그에는 `d=24449`, `d=09DEC2026`, `d=2026-12-09`가 찍힌다. 같은 날짜의 일수를 R로 확인하면 이렇다.

```r
as.numeric(as.Date("2026-12-09") - as.Date("1960-01-01"))
```

```text
[1] 24449
```

형식은 값을 바꾸지 않는다. 형식을 잃은 날짜 변수는 그냥 `24449`라는 숫자로 보인다.

### 5.5 논리값과 범주, 변환

- **논리 타입이 없다.** 비교식은 참이면 1, 거짓이면 0을 돌려주고, `IF` 문은 0과 결측을 거짓, 그 밖의 숫자를 참으로 본다.
- **범주 타입이 없다.** 코드를 숫자나 문자로 저장하고, `PROC FORMAT`으로 만든 형식으로 이름표를 붙인다. 값은 그대로이고 보이는 모양만 바뀌므로 R의 factor와는 다르다.
- **변환은 `INPUT`과 `PUT`으로 한다.** `INPUT(문자, 입력형식)`은 문자를 숫자로, `PUT(숫자, 형식)`은 숫자를 문자로 바꾼다. 앞자리 0을 살린 코드는 `put(code, z5.)`로 만든다.

```sas
data conv;
  c = '00123';
  n = input(c, best32.);    /* 123 */
  c2 = put(n, z5.);         /* '00123' */
run;
```

문자를 숫자 자리에 그냥 쓰면 SAS가 자동으로 바꾸고 로그에 `NOTE: Character values have been converted to numeric values`를 남긴다. 결과는 맞아도 의도한 변환인지 알 수 없으므로 `INPUT`으로 바꿔 쓰는 편이 낫다. `PROC IMPORT`로 CSV를 읽을 때는 앞쪽 몇 행(`GUESSINGROWS`)만 보고 타입을 정하므로, 뒤쪽에 문자가 섞인 열이나 앞자리 0이 있는 코드는 데이터 스텝의 `INPUT` 문으로 직접 읽는 것이 안전하다.

## 6. 한눈에 보기

| 개념 | R | Python / pandas | SQL (DuckDB) | SAS |
|---|---|---|---|---|
| 정수 | `integer`(32비트, `1L`) | `int`(무제한) / `int64`, `Int64` | `INTEGER`, `BIGINT` | 숫자형 |
| 실수 | `double` | `float` / `float64` | `DOUBLE` | 숫자형(8바이트) |
| 정확한 소수 | 기본 없음 | `decimal.Decimal` | `DECIMAL(p, s)` | 없음 |
| 문자 | `character` | `str` / `str`, `string` | `VARCHAR` | 문자형(고정 길이) |
| 논리 | `logical` | `bool` / `bool`, `boolean` | `BOOLEAN` | 없음(1/0) |
| 날짜 | `Date`(1970 기준 일수) | `datetime.date` / `datetime64` | `DATE` | 숫자 + 날짜 형식(1960 기준 일수) |
| 일시 | `POSIXct`(1970 기준 초) | `datetime` / `datetime64` | `TIMESTAMP` | 숫자(1960 기준 초) |
| 범주 | `factor` | `category` | `ENUM` | 형식(`PROC FORMAT`) |
| 결측 | `NA`, `NaN`, `NULL` | `None` / `NaN`, `NaT`, `pd.NA` | `NULL` | `.`, `.A`~`.Z`, 공백 |
| 결측 비교 | `NA` | `False` 또는 `<NA>` | `NULL` | 가장 작은 값 |
| 정수 넘침 | `NA` + 경고 | `int`는 없음, `int64`는 조용히 돎 | 오류 | 2^53 넘으면 정밀도 손실 |
| 정수 ÷ 정수 | 실수 | 실수(`//`는 몫) | 실수(`//`는 몫) | 실수 |
| 타입 확인 | `typeof()`, `class()`, `str()` | `type()`, `.dtype`, `.dtypes` | `typeof()`, `DESCRIBE` | `PROC CONTENTS`, `VTYPE()` |
| 변환 | `as.integer()` 등 | `int()`, `.astype()` | `CAST`, `TRY_CAST`, `::` | `INPUT()`, `PUT()` |

## 7. 언어 사이에서 옮길 때

### 7.1 날짜 기준일

날짜를 숫자로 저장하는 방식은 같아도 기준일이 다르다. 2026-12-09를 각 도구의 내부 숫자로 나타내면 이렇다.

| 도구 | 기준일 | 2026-12-09의 값 |
|---|---|---|
| R `Date`, DuckDB, Unix 시각 | 1970-01-01 | 20796 |
| SAS | 1960-01-01 | 24449 |
| Excel(Windows) | 1899-12-30 | 46365 |

![2026-12-09까지의 일수를 Excel은 1899-12-30부터 46,365일, SAS는 1960-01-01부터 24,449일, R과 DuckDB는 1970-01-01부터 20,796일로 세는 시간축](./figures/fig-date-origin.svg)

```r
as.numeric(as.Date("1970-01-01") - as.Date("1960-01-01"))
as.numeric(as.Date("2026-12-09") - as.Date("1899-12-30"))
```

```text
[1] 3653
[1] 46365
```

SAS 날짜를 숫자로만 받았다면 3653을 빼거나 `as.Date(x, origin = "1960-01-01")`로 바꾼다. R의 haven 패키지나 pandas의 `read_sas()`로 `.sas7bdat` 파일을 읽으면 날짜 형식이 붙은 변수는 날짜로 바꿔 준다. 형식이 없는 날짜 변수는 숫자로 남는다.

### 7.2 확인할 것

1. **코드와 ID는 문자로 읽는다.** 앞자리 0, 2^53을 넘는 자릿수, 계산할 일이 없는 숫자는 모두 문자다. R은 `colClasses`, pandas는 `dtype`, DuckDB는 `types`, SAS는 `INPUT` 문으로 정한다.
2. **결측의 의미를 맞춘다.** R과 pandas는 `NA`·`NaN`, SQL은 `NULL`, SAS는 `.`이다. 특히 SAS의 결측은 가장 작은 값으로 비교되고, SQL의 집계 함수는 NULL을 알아서 빼므로 같은 조건과 평균이 언어마다 다르게 나올 수 있다.
3. **정수 크기를 본다.** R의 integer는 32비트, pandas·DuckDB의 기본 정수는 64비트다. 21억을 넘는 정수 열을 R로 가져오면 double이 된다.
4. **실수는 `==`로 비교하지 않는다.** R은 `all.equal()`, Python은 `math.isclose()`, SQL은 `abs(a - b) < 1e-9`처럼 차이로 비교한다. 금액은 정수(원 단위)나 `DECIMAL`로 둔다.
5. **타입을 함께 저장하는 형식을 쓴다.** CSV는 모든 값이 글자라 읽을 때마다 타입을 다시 추측한다. Parquet은 열 타입을 파일에 적어 두므로 R(arrow), pandas, DuckDB 사이에서 정수·날짜·범주가 그대로 옮겨진다([Parquet 글](/posts/parquet-compression-sorting)).

## 정리

1. R은 모든 값이 벡터이고 원자 타입은 logical, integer(32비트), double, character가 중심이다. factor, Date, POSIXct는 숫자에 속성을 붙인 것이다.
2. Python의 `int`는 크기 제한이 없지만 NumPy·pandas의 `int64`는 고정 크기이고 넘치면 조용히 돈다. pandas에서 결측이 있는 정수 열은 `float64`가 되므로 `Int64`를 쓴다. pandas 3의 기본 문자열 dtype은 `str`이다.
3. SQL은 열마다 타입이 정해지고 결측은 `NULL` 하나다. 3값 논리를 따르고 집계는 NULL을 뺀다. 정수 나눗셈은 데이터베이스마다 다르다. SQLite는 값마다 타입이 붙는다.
4. SAS는 숫자형과 문자형 두 가지뿐이다. 문자 길이는 처음 나온 문장으로 정해지고, 숫자형 결측은 가장 작은 값으로 비교되며, 날짜는 1960-01-01부터의 일수다.
5. 언어 사이에서 옮길 때는 코드를 문자로 읽고, 결측과 날짜 기준일을 맞추고, 가능하면 타입을 함께 저장하는 Parquet을 쓴다.

## 참고자료

- [R Language Definition - Objects](https://cran.r-project.org/doc/manuals/r-release/R-lang.html#Objects)
- Hadley Wickham, [*Advanced R* (2nd ed.), Vectors](https://adv-r.hadley.nz/vectors-chap.html)
- [Python 공식 문서 - Built-in Types](https://docs.python.org/3/library/stdtypes.html)
- [NumPy - Data types](https://numpy.org/doc/stable/user/basics.types.html)
- [pandas - Nullable integer data type](https://pandas.pydata.org/docs/user_guide/integer_na.html)
- [pandas 3.0 - Migration guide for the new string data type](https://pandas.pydata.org/docs/user_guide/migration-3-strings.html)
- [DuckDB - Data Types](https://duckdb.org/docs/stable/sql/data_types/overview)
- [SQLite - Datatypes In SQLite](https://www.sqlite.org/datatype3.html)
- [SAS 9.4 Language Reference: Concepts - Working with Missing Values](https://documentation.sas.com/doc/en/lrcon/9.4/p175x77t7k6kggn1io94yedqagl3.htm)
- [SAS 9.4 Language Reference: Concepts - About SAS Date, Time, and Datetime Values](https://documentation.sas.com/doc/en/lrcon/9.4/p1wj0wt2ebe2a0n1lv4lem9hdc0v.htm)
