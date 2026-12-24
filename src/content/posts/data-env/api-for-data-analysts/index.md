---
title: 'API 입문: 데이터 분석가가 알아야 할 HTTP, REST, JSON, 인증'
published: 2026-12-03
draft: false
description: 'API의 뜻, HTTP 요청과 응답(메서드, 상태 코드, 헤더), REST와 JSON, API 키와 토큰 인증, 호출 제한과 페이지 나누기, 타임아웃과 재시도를 GitHub API를 curl, Python, R로 직접 호출하며 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 8
tags: ['데이터 엔지니어링', 'Python', 'R']
---

공공데이터, 주가, 날씨, 사내 시스템의 자료는 CSV 파일보다 **API**로 받는 경우가 점점 많아진다. 이 글은 API가 무엇인지, 웹 API를 호출할 때 오가는 HTTP 요청과 응답의 구조, 인증과 호출 제한, 실패에 대비하는 코드를 정리한다. 예시는 키 없이 호출할 수 있는 GitHub REST API를 curl, Python, R로 실제 호출한 결과다. 출력은 2026년 12월 3일에 실행한 값이라 별 개수 같은 숫자는 실행 시점마다 달라진다.

## 1. API란

**API(Application Programming Interface)는 한 프로그램이 다른 프로그램의 기능이나 데이터를 쓰도록 정해 둔 약속**이다. 무엇을 요청할 수 있는지, 어떤 형식으로 요청하는지, 어떤 형식으로 답이 오는지를 정한다. 식당의 메뉴판과 비슷하다. 손님은 주방이 어떻게 돌아가는지 몰라도 메뉴판에 있는 이름으로 주문하면 음식을 받는다.

API라는 말은 범위가 넓다.

| 종류 | 예 | 호출 방법 |
|---|---|---|
| 라이브러리 API | `pandas.read_csv()`, R의 `lm()` | 같은 프로그램 안에서 함수 호출 |
| 운영체제 API | 파일 열기, 프로세스 만들기 | 시스템 호출 |
| **웹 API** | 공공데이터포털, KOSIS, GitHub, OpenAI | **네트워크로 HTTP 요청** |

데이터 분석에서 "API로 받는다"고 하면 대부분 웹 API를 말한다. 이 글도 웹 API만 다룬다.

## 2. HTTP 요청과 응답

웹 API는 브라우저가 웹 페이지를 받을 때와 같은 HTTP를 쓴다. 차이는 응답이 사람이 볼 HTML이 아니라 **프로그램이 읽을 데이터(주로 JSON)** 라는 점이다.

![클라이언트가 메서드, URL, 헤더를 담은 요청을 보내고 API 서버가 상태 코드, 헤더, JSON 본문을 담은 응답을 돌려주는 흐름](./figures/fig-api-request.svg)

### 2.1 요청의 구성

요청은 **메서드, URL, 헤더, 본문** 네 부분이다. URL은 다시 나뉜다.

```text
https://api.github.com/search/repositories?q=language:R&sort=stars&per_page=5
└──────── 기본 URL ──────┘└── 엔드포인트 ──┘└──────── 쿼리 매개변수 ────────┘
```

- **기본 URL(base URL)**: API 서버 주소. 서비스마다 하나다.
- **엔드포인트(endpoint)**: 어떤 자원을 원하는지. `/repos/{owner}/{repo}`처럼 경로 안에 값이 들어가기도 한다(경로 매개변수).
- **쿼리 매개변수(query parameter)**: `?` 뒤에 `이름=값`을 `&`로 잇는다. 검색어, 정렬, 개수 같은 옵션이다. 공백이나 `:` 같은 문자는 `%3A`처럼 **URL 인코딩**해서 보낸다.

메서드는 자원에 무엇을 할지를 나타낸다. 데이터를 받기만 하는 분석 작업은 거의 `GET`이다.

| 메서드 | 뜻 | 본문 | 예 |
|---|---|---|---|
| `GET` | 조회 | 없음 | 저장소 정보 받기 |
| `POST` | 생성, 또는 조회 조건이 길 때 | 있음 | 이슈 만들기, 모델에 프롬프트 보내기 |
| `PUT` / `PATCH` | 전체 / 일부 수정 | 있음 | 설정 바꾸기 |
| `DELETE` | 삭제 | 보통 없음 | 이슈 지우기 |

### 2.2 응답의 구성

응답은 **상태 코드, 헤더, 본문**이다. curl의 `-i` 옵션으로 헤더까지 볼 수 있다.

```bash
curl -i https://api.github.com/repos/jjyun98/jjyun98.github.io
```

```text
HTTP/2 200
date: Wed, 02 Dec 2026 15:27:19 GMT
content-type: application/json; charset=utf-8
x-ratelimit-limit: 60
x-ratelimit-remaining: 58
x-ratelimit-used: 2
x-ratelimit-resource: core
x-ratelimit-reset: 1796228839

{
  "id": 633873540,
  "name": "jjyun98.github.io",
  "full_name": "jjyun98/jjyun98.github.io",
  "private": false,
  ...
```

(헤더는 일부만 옮겼다.) `200`은 성공, `content-type`은 본문이 JSON이라는 뜻이다. `x-ratelimit-*`는 호출 제한 정보로 5절에서 다룬다.

없는 저장소를 요청하면 상태 코드가 `404`이고, 본문에 오류 설명이 온다.

```bash
curl https://api.github.com/repos/jjyun98/no-such-repo
```

```text
{
  "message": "Not Found",
  "documentation_url": "https://docs.github.com/rest/repos/repos#get-a-repository",
  "status": "404"
}
```

상태 코드는 첫 자리로 성격이 갈린다. **4xx는 요청한 쪽 잘못, 5xx는 서버 쪽 문제**라는 구분이 6절의 재시도 판단으로 이어진다.

| 코드 | 뜻 | 흔한 원인 | 다시 보내면 |
|---|---|---|---|
| 200 OK | 성공 | | |
| 201 Created | 생성 성공(`POST`) | | |
| 400 Bad Request | 요청 형식 오류 | 매개변수 이름·값 오류 | 같은 결과. 요청을 고친다 |
| 401 Unauthorized | 인증 실패 | 키 누락, 만료된 토큰 | 같은 결과. 키를 확인한다 |
| 403 Forbidden | 권한 없음 | 권한 범위 밖, 일부 서비스는 호출 제한 초과 | 권한 문제면 같은 결과. 호출 제한이면 초기화 뒤 다시 |
| 404 Not Found | 자원 없음 | 오타, 비공개 자원 | 같은 결과 |
| 429 Too Many Requests | 호출 제한 초과 | 짧은 시간에 너무 많이 호출 | 기다렸다가 다시 |
| 500, 502, 503, 504 | 서버 오류, 게이트웨이 오류, 일시 중단, 시간 초과 | 서버 과부하, 점검 | 잠시 뒤 다시 |

## 3. REST와 JSON

### 3.1 REST

**REST는 웹 API를 설계하는 관례**다. 표준 문서라기보다 다음 습관의 묶음이다.

- 다루는 대상을 **자원(resource)** 으로 보고 URL로 이름 붙인다: `/repos/jjyun98/jjyun98.github.io`, `/users/jjyun98`.
- 자원에 대한 동작은 URL이 아니라 **HTTP 메서드**로 나타낸다: `GET /issues`(조회), `POST /issues`(생성). `/getIssues`, `/createIssue` 같은 이름을 쓰지 않는다.
- 서버는 요청 사이의 상태를 기억하지 않는다(**무상태, stateless**). 그래서 인증 정보를 요청마다 헤더에 담아 보낸다.

REST 말고도 필요한 필드만 골라 받는 GraphQL, 서버끼리 빠르게 통신하는 gRPC 같은 방식이 있지만, 공개 데이터 API는 대부분 REST다.

### 3.2 JSON

**JSON(JavaScript Object Notation)은 이름-값 쌍과 배열로 데이터를 적는 텍스트 형식**이다. 분석 도구의 자료 구조와 이렇게 대응한다.

| JSON | 예 | Python | R(`jsonlite`) |
|---|---|---|---|
| 객체 `{}` | `{"name": "mlr", "stars": 1686}` | `dict` | 이름 붙은 리스트 |
| 배열 `[]` | `[1686, 1222, 1161]` | `list` | 벡터 |
| 객체의 배열 | `[{"name": ...}, {"name": ...}]` | `list` of `dict` | **데이터 프레임** |
| 중첩 객체 | `{"owner": {"login": "mlr-org"}}` | 중첩 `dict` | 데이터 프레임 안의 데이터 프레임 |
| `null` | `"license": null` | `None` | `NA` |

API 응답은 보통 "객체의 배열"에 중첩 객체가 섞여 있다. 분석하려면 이를 펴서(flatten) 행과 열이 있는 표로 만들어야 한다. 아래 두 절에서 Python과 R로 이 과정을 보인다. 중첩을 다루는 tidyr 방법은 [계층형 자료와 웹 스크래핑](/posts/r4ds-hierarchical-web) 글에 있다.

## 4. Python으로 호출하기

`requests` 패키지가 사실상 표준이다(`pip install requests` 또는 `uv add requests`). 첫 요청은 저장소 하나의 정보, 두 번째는 검색 API로 "R 언어로 작성된 `statistics` 주제 저장소"를 별이 많은 순서로 5개 받는다.

```python
import requests

BASE = "https://api.github.com"
HEADERS = {"Accept": "application/vnd.github+json",
           "X-GitHub-Api-Version": "2022-11-28"}

r = requests.get(f"{BASE}/repos/jjyun98/jjyun98.github.io",
                 headers=HEADERS, timeout=10)
print(r.status_code, r.headers["Content-Type"])
repo = r.json()
print(repo["full_name"], repo["language"], repo["created_at"])

params = {"q": "language:R topic:statistics", "sort": "stars",
          "order": "desc", "per_page": 5}
r = requests.get(f"{BASE}/search/repositories", headers=HEADERS,
                 params=params, timeout=10)
r.raise_for_status()
print(r.url)
data = r.json()
for item in data["items"]:
    print(f'{item["full_name"]:<40} {item["stargazers_count"]:>6}')
```

```text
200 application/json; charset=utf-8
jjyun98/jjyun98.github.io HTML 2023-04-28T13:32:11Z
https://api.github.com/search/repositories?q=language%3AR+topic%3Astatistics&sort=stars&order=desc&per_page=5
mlr-org/mlr                                1686
ddsjoberg/gtsummary                        1222
easystats/performance                      1161
easystats/easystats                        1161
easystats/see                               958
```

짚어 둘 점이 셋이다.

- **`params`에 딕셔너리를 넘기면 URL 인코딩을 대신 해 준다.** 출력한 `r.url`에서 `:`가 `%3A`로, 공백이 `+`로 바뀐 것을 볼 수 있다. URL 문자열을 직접 이어 붙이면 이 부분에서 실수하기 쉽다.
- **`timeout`을 항상 준다.** 기본값은 무한 대기라서 서버가 응답하지 않으면 스크립트가 영원히 멈춘다.
- **`raise_for_status()`** 는 상태 코드가 4xx, 5xx이면 예외를 낸다. 이것 없이 `r.json()`부터 부르면 오류 응답을 정상 데이터처럼 처리하게 된다.

응답의 `items`는 객체의 배열이라 `pandas.json_normalize()`로 바로 표가 된다. 중첩된 `owner.login`, `license.spdx_id`는 점으로 이은 열 이름이 된다.

```python
import pandas as pd

df = pd.json_normalize(data["items"])
df = df[["full_name", "stargazers_count", "owner.login", "license.spdx_id"]]
print(df.shape)
```

```text
(5, 4)
```

## 5. R로 호출하기

`GET` 요청 하나로 끝나는 API는 `jsonlite::fromJSON()`에 URL을 바로 넘기면 된다. 객체의 배열을 데이터 프레임으로 자동 변환한다.

```r
library(jsonlite)
url <- "https://api.github.com/search/repositories?q=language:R+topic:statistics&sort=stars&order=desc&per_page=5"
res <- fromJSON(url)
names(res)
items <- res$items
class(items)
dim(items)
items[, c("full_name", "stargazers_count")]
class(items$owner)
items$owner$login
```

```text
[1] "total_count"        "incomplete_results" "items"
[1] "data.frame"
[1]  5 82
              full_name stargazers_count
1           mlr-org/mlr             1686
2   ddsjoberg/gtsummary             1222
3 easystats/performance             1161
4   easystats/easystats             1161
5         easystats/see              958
[1] "data.frame"
[1] "mlr-org"   "ddsjoberg" "easystats" "easystats" "easystats"
```

저장소 하나가 82개 열로 펴졌고, 중첩 객체 `owner`는 데이터 프레임 안의 데이터 프레임으로 들어갔다. `flatten(items)`을 쓰면 `owner.login` 같은 열로 펼 수 있다.

헤더에 인증 토큰을 넣거나, 재시도와 호출 제한 처리가 필요하면 **`httr2`** 패키지를 쓴다. `req_headers()`, `req_url_query()`, `req_timeout()`, `req_retry()`, `req_perform()`을 파이프로 잇는 구조라 다음 두 절의 내용을 그대로 옮길 수 있다.

## 6. 인증, 호출 제한, 페이지 나누기

### 6.1 인증

대부분의 데이터 API는 누가 호출하는지 알아야 한다. 흔한 방식은 셋이다.

| 방식 | 보내는 곳 | 예 | 특징 |
|---|---|---|---|
| API 키 | 쿼리(`?serviceKey=...`) 또는 헤더 | 공공데이터포털, KOSIS | 가입하면 발급. 간단하지만 URL에 넣으면 로그에 남는다 |
| 토큰(Bearer) | 헤더 `Authorization: Bearer <토큰>` | GitHub 개인 토큰, OpenAI | 권한 범위와 만료일을 정할 수 있다 |
| OAuth | 로그인 창을 거쳐 토큰 발급 | 구글, 트위터(X) | 다른 사람의 계정 자료에 접근할 때. 받은 토큰은 Bearer로 쓴다 |

**키와 토큰은 코드에 적지 않는다.** 노트북을 공유하거나 Git에 올리는 순간 유출된다. 환경 변수나 `.env` 파일(`.gitignore`에 등록)에 두고 읽는다.

```python
import os
token = os.environ["GITHUB_TOKEN"]
headers = {**HEADERS, "Authorization": f"Bearer {token}"}
```

R에서는 `~/.Renviron`에 `GITHUB_TOKEN=...`을 적고 `Sys.getenv("GITHUB_TOKEN")`으로 읽는다.

### 6.2 호출 제한

서버를 보호하려고 API마다 일정 시간에 호출할 수 있는 횟수를 정해 둔다(rate limit). 2.2절 응답 헤더의 `x-ratelimit-limit: 60`은 인증 없이 시간당 60회까지, `x-ratelimit-remaining: 58`은 남은 횟수, `x-ratelimit-reset`은 횟수가 다시 채워지는 시각(유닉스 시간, 초)이다. GitHub은 토큰으로 인증하면 시간당 5,000회로 늘어나고, 검색 API는 이와 별도로 분당 제한이 있다.

반복문으로 수백 번 호출할 때는 남은 횟수를 확인하고, 호출 사이에 `time.sleep()`으로 간격을 둔다. 공공데이터포털처럼 하루 호출 횟수를 정해 두는 API도 많으므로, 같은 요청을 반복하지 않게 받은 응답을 파일로 저장해 두는 습관이 좋다.

### 6.3 페이지 나누기

결과가 많으면 API는 한 번에 일부만 돌려준다(pagination). GitHub은 `per_page`(최대 100)와 `page`로 범위를 정하고, 다음 페이지 주소를 응답 헤더 `Link`에 담는다. `requests`에서는 `r.links["next"]["url"]`로 꺼낼 수 있다. 서비스에 따라 `pageNo`와 `numOfRows`(공공데이터포털), `offset`과 `limit`, 응답 본문의 `next_cursor` 같은 이름을 쓴다. 어떤 방식이든 **"다음이 없을 때까지 반복해서 받고 이어 붙인다"** 는 구조는 같다.

## 7. 실패에 대비하기

API는 네트워크 건너편에 있어서 내 코드가 맞아도 실패한다. 이 블로그도 정적 사이트를 빌드할 때 GitHub 활동 달력을 그리려고 외부 API를 부르는데, 그 서버가 응답하지 않자 연결 시간 초과(`Connect Timeout Error`)로 **빌드 전체가 실패**한 적이 있다. 글 수백 편은 다 만들어 놓고 홈 화면 장식 하나 때문에 멈춘 것이다.

실패에 대비하는 원칙은 다음과 같다.

1. **시간 제한(timeout)을 둔다.** 연결 시간 초과(`ConnectTimeout`, 서버에 닿지도 못함)와 읽기 시간 초과(`ReadTimeout`, 연결은 됐는데 응답이 안 옴)를 구분해 둔다.
2. **다시 보내서 나아질 수 있는 실패만 재시도한다.** 시간 초과, 연결 오류, 429, 5xx가 해당한다. 400, 401, 404는 몇 번을 보내도 같으니 바로 실패시킨다.
3. **재시도 간격을 점점 늘린다(지수 백오프).** 1초 간격으로 계속 두드리면 과부하인 서버를 더 괴롭히고 호출 제한도 빨리 소진된다. 429 응답에 `Retry-After` 헤더가 있으면 그만큼 기다린다.
4. **끝내 실패하면 어떻게 할지 정한다.** 분석 파이프라인이면 멈추고 알리는 것이 맞고, 웹 페이지의 부가 기능이면 마지막으로 저장한 값을 쓰거나 그 부분만 빼고 진행한다.

1~3을 함수 하나로 묶으면 다음과 같다. 마지막 두 호출은 실패를 보이기 위한 주소다. `10.255.255.1`은 응답하지 않는 사설 주소이고, `httpbin.org/status/503`은 항상 503을 돌려주는 테스트용 주소다.

```python
import time
import requests

RETRY_STATUS = {429, 500, 502, 503, 504}

def get_json(url, retries=3, timeout=5, **kwargs):
    for attempt in range(1, retries + 1):
        try:
            r = requests.get(url, timeout=timeout, **kwargs)
        except (requests.Timeout, requests.ConnectionError) as e:
            err = type(e).__name__
        else:
            if r.status_code not in RETRY_STATUS:
                r.raise_for_status()      # 4xx는 다시 보내도 같으므로 바로 실패
                return r.json()
            err = f"HTTP {r.status_code}"
        print(f"{attempt}회 실패: {err}")
        if attempt < retries:
            time.sleep(2 ** attempt)      # 2초, 4초, ... 간격을 늘린다
    raise RuntimeError(f"{retries}회 모두 실패: {url}")

try:
    get_json("https://api.github.com/repos/jjyun98/no-such-repo")
except requests.HTTPError as e:
    print("HTTPError:", e.response.status_code, e.response.json()["message"])

try:
    get_json("http://10.255.255.1/api", retries=3, timeout=2)
except RuntimeError as e:
    print(e)

try:
    get_json("https://httpbin.org/status/503", retries=2)
except RuntimeError as e:
    print(e)
```

```text
HTTPError: 404 Not Found
1회 실패: ConnectTimeout
2회 실패: ConnectTimeout
3회 실패: ConnectTimeout
3회 모두 실패: http://10.255.255.1/api
1회 실패: HTTP 503
2회 실패: HTTP 503
2회 모두 실패: https://httpbin.org/status/503
```

404는 재시도 없이 바로 끝났고, 시간 초과와 503은 정해진 횟수만큼 간격을 두고 다시 시도한 뒤 실패를 알렸다. 이 함수는 403을 바로 실패로 처리한다. GitHub처럼 호출 제한 초과에 403을 돌려주는 API라면 응답 헤더의 `x-ratelimit-remaining`이 `0`인지 보고, 그렇다면 `x-ratelimit-reset` 시각까지 기다렸다가 다시 보내도록 분기를 더한다. 실무에서는 이 로직을 직접 쓰기보다 `urllib3`의 `Retry`를 `requests` 세션에 붙이거나 `tenacity` 패키지를, R에서는 `httr2::req_retry()`를 쓰면 된다. 원리는 같다.

## 8. 비교: 데이터를 받는 방법

| | 파일 다운로드 | 웹 API | 웹 스크래핑 | DB 직접 접속 |
|---|---|---|---|---|
| 형태 | CSV, 엑셀, Parquet | JSON(가끔 XML, CSV) | HTML | SQL 결과 표 |
| 최신성 | 파일 갱신 주기에 묶임 | 호출 시점 값 | 페이지 갱신 시점 값 | 실시간 |
| 필요한 범위만 | 어렵다(전체를 받는다) | 매개변수로 고른다 | 페이지 단위 | 쿼리로 고른다 |
| 형식 안정성 | 높음 | 버전으로 관리되어 높음 | 사이트 개편 때 깨진다 | 높음 |
| 제약 | 거의 없음 | 인증, 호출 제한 | 이용약관, `robots.txt`, 부하 | 접속 권한, 내부망 |
| 쓰는 때 | 일회성 분석, 큰 원자료 | 정기 수집, 일부만 필요 | **API가 없을 때만** | 사내 자료 |

같은 자료를 여러 방법으로 받을 수 있으면 **API → 파일 → 스크래핑** 순서로 검토한다. API가 있는데 스크래핑하면 약관 위반이 될 수 있고, 사이트 화면이 바뀔 때마다 코드를 고쳐야 한다.

## 정리

1. 웹 API는 **HTTP 요청(메서드 + URL + 헤더 + 본문)** 을 보내고 **응답(상태 코드 + 헤더 + JSON 본문)** 을 받는 구조다. 분석용 수집은 대부분 `GET`과 쿼리 매개변수로 끝난다.
2. **상태 코드부터 확인한다.** 4xx는 내 요청을 고칠 문제, 5xx와 429는 기다렸다 다시 보낼 문제다.
3. JSON의 "객체의 배열"은 표가 된다. Python은 `pd.json_normalize()`, R은 `jsonlite::fromJSON()`과 `flatten()`.
4. 키와 토큰은 환경 변수에 두고, 호출 제한과 페이지 나누기를 반복문에 반영한다.
5. **timeout은 항상, 재시도는 일시적 실패에만, 간격은 점점 길게.** API가 끝내 실패했을 때 전체를 멈출지 일부만 뺄지도 미리 정한다.

## 참고자료

- [GitHub Docs - Getting started with the REST API](https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api)
- [GitHub Docs - Rate limits for the REST API](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [MDN - HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status)
- [Requests: HTTP for Humans](https://requests.readthedocs.io/)
- [httr2 - Wrapping APIs](https://httr2.r-lib.org/articles/wrapping-apis.html)
- [jsonlite - Fetching JSON data from REST APIs](https://cran.r-project.org/web/packages/jsonlite/vignettes/json-apis.html)
