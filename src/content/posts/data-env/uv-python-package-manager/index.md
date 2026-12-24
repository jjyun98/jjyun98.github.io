---
title: 'uv 정리: 파이썬 버전, 가상환경, 패키지를 도구 하나로 관리하기'
published: 2026-12-04
draft: false
description: 'pip, venv, pyenv, pipx, pip-tools를 대신하는 uv의 프로젝트 관리(init, add, lock, sync, run), 잠금 파일과 재현성, 파이썬 버전 관리, 단일 스크립트 의존성, uvx, pip 호환 명령, 속도가 빠른 이유를 직접 실행한 출력과 함께 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 9
tags: ['데이터 엔지니어링', 'Python']
---

파이썬으로 분석을 하다 보면 "내 PC에서는 되는데"라는 말을 자주 듣는다. 파이썬 버전, 가상환경, 패키지 버전이 사람마다 다르기 때문이다. 지금까지는 pyenv로 파이썬을, venv로 가상환경을, pip으로 패키지를, pip-tools나 Poetry로 버전 고정을 따로 관리했다. **uv는 이 일을 실행 파일 하나로 처리한다.** [외장 드라이브 .bat 글](/posts/portable-bat-uv)에서는 `uv run` 한 줄만 썼는데, 이 글은 uv 전체를 정리한다. 출력은 macOS에서 uv 0.13.12로 실행한 결과이고, 패키지 버전과 시간은 실행 시점과 PC에 따라 다르다.

## 1. uv란

[uv](https://docs.astral.sh/uv/)는 코드 린터 Ruff를 만든 Astral이 Rust로 만든 **파이썬 패키지·프로젝트 관리자**다. 하는 일을 기존 도구와 맞대 보면 이렇다.

| 하는 일 | 기존 도구 | uv |
|---|---|---|
| 파이썬 설치, 버전 전환 | pyenv, 공식 설치 파일 | `uv python install`, `uv python pin` |
| 가상환경 만들기 | `python -m venv`, virtualenv | `uv venv` (프로젝트에서는 자동) |
| 패키지 설치 | pip | `uv add`, `uv pip install` |
| 버전 고정(잠금) | pip-tools, `pip freeze`, Poetry | `uv lock`, `uv.lock` |
| 명령줄 도구 실행·설치 | pipx | `uvx`, `uv tool install` |
| 스크립트별 의존성 | 없음 | `uv run script.py` (PEP 723) |

설치는 파이썬이 없어도 된다.

```bash
# macOS, Linux
curl -LsSf https://astral.sh/uv/install.sh | sh
# Windows (PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
# 또는 brew install uv, winget install astral-sh.uv, pip install uv
```

## 2. 프로젝트 만들기

### 2.1 `uv init`

```bash
uv init --no-package sales-report
cd sales-report
```

```text
Initialized project `sales-report` at `.../sales-report`
.  ..  .git  .gitignore  .python-version  main.py  pyproject.toml  README.md
```

`--no-package`는 배포할 패키지가 아니라 **분석 스크립트를 모아 둔 프로젝트**라는 뜻이다. 빌드 설정 없이 `main.py`만 만든다. 라이브러리로 배포할 코드라면 `--package`나 `--lib`을 쓴다. 생긴 파일은 다음과 같다.

| 파일 | 역할 |
|---|---|
| `pyproject.toml` | 프로젝트 이름, 파이썬 요구 버전, **직접 쓰는 패키지 목록** |
| `.python-version` | 이 폴더에서 쓸 파이썬 버전(`3.12`) |
| `.gitignore` | `.venv` 등을 Git에서 제외 |
| `main.py` | 예시 스크립트 |

```toml
[project]
name = "sales-report"
version = "0.1.0"
description = "Add your description here"
readme = "README.md"
requires-python = ">=3.12"
dependencies = []
```

### 2.2 `uv add`

```bash
uv add pandas pyarrow
```

```text
Using CPython 3.12.13
Creating virtual environment at: .venv
Resolved 6 packages in 6ms
Installed 5 packages in 29ms
 + numpy==2.5.5
 + pandas==3.1.2
 + pyarrow==26.0.1
 + python-dateutil==4.0.0
 + tzdata==2026.6
```

명령 하나가 세 가지를 한다.

1. `pyproject.toml`의 `dependencies`에 `pandas>=3.1.2`, `pyarrow>=26.0.1`을 적는다.
2. 의존성 전체(numpy, python-dateutil 등 따라오는 패키지 포함)의 정확한 버전을 계산해 **`uv.lock`** 에 적는다.
3. 프로젝트 폴더에 `.venv`가 없으면 만들고, 잠금 파일대로 설치한다.

`pip install`과 달리 **가상환경을 직접 만들거나 활성화(`activate`)할 필요가 없다.**

테스트나 코드 정리처럼 분석 실행에는 필요 없고 개발할 때만 쓰는 패키지는 `--dev`로 따로 둔다.

```bash
uv add --dev ruff pytest
```

```toml
dependencies = [
    "pandas>=3.1.2",
    "pyarrow>=26.0.1",
]

[dependency-groups]
dev = [
    "pytest>=9.2.0",
    "ruff>=0.17.6",
]
```

빼려면 `uv remove pandas`다. `pyproject.toml`, `uv.lock`, `.venv`가 함께 바뀐다.

### 2.3 `uv run`

```bash
uv run main.py
uv run python -c "import pandas, sys; print(sys.version.split()[0], pandas.__version__)"
```

```text
Hello from sales-report!
3.12.13 3.1.2
```

`uv run`은 실행하기 전에 **`.venv`가 `uv.lock`과 맞는지 확인하고, 다르면 맞춘 뒤** 그 환경에서 명령을 실행한다. 누군가 `pyproject.toml`에 패키지를 추가한 저장소를 `git pull`로 받았어도 `uv run`만 하면 된다. `uv run pytest`, `uv run ruff check .`처럼 가상환경 안의 어떤 명령이든 붙일 수 있다.

## 3. 잠금 파일과 재현

### 3.1 `pyproject.toml`과 `uv.lock`

두 파일은 역할이 다르다.

| | `pyproject.toml` | `uv.lock` |
|---|---|---|
| 적는 것 | 내가 직접 쓰는 패키지와 **허용 범위**(`pandas>=3.1.2`) | 따라오는 패키지까지 **정확한 버전과 해시** |
| 누가 고치나 | 사람(`uv add`가 대신 써 주기도 함) | uv만. 손으로 고치지 않는다 |
| 운영체제 | 무관 | 한 파일에 Windows, macOS, Linux 경우를 모두 담는다 |
| Git | 올린다 | **올린다** |

![pyproject.toml의 허용 범위로 uv.lock을 만들고, uv sync가 Windows, macOS, Linux에 같은 버전의 .venv를 만드는 흐름](./figures/fig-uv-lock.svg)

`requirements.txt`를 `pip freeze`로 만들면 그 PC의 운영체제와 파이썬 버전에서 설치된 결과만 남는다. `uv.lock`은 처음부터 모든 플랫폼을 고려해 계산하므로, Windows 동료와 Linux 서버가 같은 잠금 파일을 쓸 수 있다. 위 예시의 잠금 파일은 330줄이고, 맨 앞에 플랫폼과 파이썬 버전별 분기(`resolution-markers`)가 적혀 있다.

Git에 올릴 것과 올리지 않을 것은 다음과 같다.

| 올린다 | 올리지 않는다 |
|---|---|
| `pyproject.toml`, `uv.lock`, `.python-version`, 코드 | `.venv` (PC마다 다시 만든다. 기본 `.gitignore`에 들어 있다) |

### 3.2 `uv sync`: 잠금 파일대로 환경 만들기

저장소를 새로 받은 사람은 `uv sync` 한 번으로 같은 환경을 만든다. `.venv`를 지우고 다시 만들어 봤다.

```bash
rm -rf .venv
uv sync
```

```text
Using CPython 3.12.13
Creating virtual environment at: .venv
Resolved 13 packages in 4ms
Installed 11 packages in 33ms
 + iniconfig==2.3.1
 + numpy==2.5.5
 ...
 + ruff==0.17.6
 + tzdata==2026.6
```

패키지가 이미 캐시에 있어서 11개 설치에 33ms가 걸렸다(이유는 7절). 서버에서 분석만 돌릴 때는 개발용 패키지를 뺀다.

```bash
uv sync --no-dev
```

```text
Resolved 13 packages in 5ms
Uninstalled 6 packages in 25ms
 - iniconfig==2.3.1
 - packaging==26.4
 - pluggy==1.7.0
 - pygments==2.21.0
 - pytest==9.2.0
 - ruff==0.17.6
```

`sync`는 **설치만 하는 게 아니라 잠금 파일에 없는 패키지를 지운다.** 그래서 `.venv`에 손으로 설치한 패키지가 남지 않고, 환경이 항상 잠금 파일과 같다.

### 3.3 자동화에서 쓰는 옵션

| 명령 | 하는 일 | 쓰는 곳 |
|---|---|---|
| `uv sync --locked` | `uv.lock`이 `pyproject.toml`과 어긋나면 오류 | CI, 배포. 잠금 파일 갱신을 빼먹었는지 잡는다 |
| `uv sync --frozen` | 확인 없이 `uv.lock` 그대로 설치 | 잠금 파일만 믿고 빠르게 설치할 때 |
| `uv lock --check` | 잠금 파일이 최신인지만 확인 | 커밋 전 검사 |
| `uv lock --upgrade-package pandas` | pandas만 허용 범위 안의 최신으로 | 패키지 하나만 올릴 때 |
| `uv lock --upgrade` | 전체를 최신으로 | 정기 갱신 |

## 4. 파이썬 버전 관리

uv는 이미 설치된 파이썬(Homebrew, 시스템 파이썬 등)을 찾아 쓰고, 필요한 버전이 없으면 **독립 실행형 파이썬을 내려받는다.** 관리자 권한도, 시스템 PATH 수정도 필요 없다.

```bash
uv python list --only-installed
```

```text
cpython-3.15.2-macos-aarch64-none     /opt/homebrew/bin/python3.15 -> ../Cellar/python@3.15/3.15.2/bin/python3.15
cpython-3.12.13-macos-aarch64-none    ~/.local/share/uv/python/cpython-3.12-macos-aarch64-none/bin/python3.12
cpython-3.11.14-macos-aarch64-none    ~/.local/share/uv/python/cpython-3.11-macos-aarch64-none/bin/python3.11
cpython-3.9.6-macos-aarch64-none      /usr/bin/python3
```

(일부 줄만 옮겼다.) Homebrew의 3.15, uv가 받은 3.12와 3.11, macOS 기본 3.9가 함께 보인다. 프로젝트의 버전을 3.13으로 바꿔 보자.

```bash
uv python pin 3.13
uv run python --version
```

```text
Downloading cpython-3.13.18-macos-aarch64-none (download) (24.4MiB)
 Downloaded cpython-3.13.18-macos-aarch64-none (download)
Updated `.python-version` from `3.12` -> `3.13`
Using CPython 3.13.18
Removed virtual environment at: .venv
Creating virtual environment at: .venv
...
Installed 11 packages in 63ms
Python 3.13.18
```

3.13이 없어서 내려받았고, `.python-version`을 고쳤고, 다음 `uv run`에서 가상환경을 3.13으로 다시 만들었다. 버전을 바꾸는 데 pyenv도, 가상환경을 지우는 명령도 필요 없었다. 고를 수 있는 범위는 `pyproject.toml`의 `requires-python`(`>=3.12`)이 정한다.

## 5. 스크립트 하나만 실행할 때

프로젝트를 만들 정도는 아닌 한 파일짜리 스크립트도 있다. 이런 파일은 **의존성을 파일 안에 적어 둘 수 있다**(PEP 723 인라인 메타데이터).

```python
# fetch_stars.py
import requests

r = requests.get("https://api.github.com/repos/astral-sh/uv", timeout=10)
print(r.json()["full_name"], r.json()["license"]["spdx_id"])
```

그냥 실행하면 `requests`가 없어서 실패한다.

```text
ModuleNotFoundError: No module named 'requests'
```

`uv add --script`로 의존성을 적는다.

```bash
uv add --script fetch_stars.py requests
uv run fetch_stars.py
```

```python
# /// script
# requires-python = ">=3.13"
# dependencies = [
#     "requests>=2.34.2",
# ]
# ///
import requests
...
```

```text
Installed 5 packages in 5ms
astral-sh/uv Apache-2.0
```

파일 맨 위에 주석 블록이 생겼다. `uv run`은 이 블록을 읽어 임시 환경을 만들고 실행한다. 이 파일만 메일로 보내도 받는 사람은 `uv run fetch_stars.py` 한 줄로 실행할 수 있다. 블록이 없는 스크립트에 한 번만 패키지를 붙여 실행하려면 `uv run --with requests fetch_stars.py`도 된다. API 호출에 대해서는 [API 입문](/posts/api-for-data-analysts) 글에 정리했다.

## 6. 도구 실행과 pip 호환 명령

### 6.1 `uvx`: 설치 없이 도구 실행

Ruff, Black, `jupyter`처럼 프로젝트 코드가 아니라 **명령줄 도구로 쓰는 패키지**는 프로젝트 의존성에 넣지 않아도 된다.

```bash
uvx ruff --version
uvx --from 'ruff==0.6.0' ruff --version
```

```text
ruff 0.17.6
ruff 0.6.0
```

`uvx`(`uv tool run`의 줄임)는 도구를 격리된 임시 환경에서 실행한다. 버전을 지정하면 그 버전으로 실행되므로 예전 버전 동작을 확인할 때도 편하다. 매일 쓰는 도구는 `uv tool install ruff`로 설치해 PATH에 둔다(pipx와 같은 역할).

Jupyter도 같은 방식으로 쓸 수 있다. `uv run --with jupyter jupyter lab`은 프로젝트 환경에 Jupyter를 잠깐 얹어 실행하므로, 노트북에서 프로젝트 패키지를 그대로 import할 수 있다. VS Code에서는 인터프리터로 프로젝트의 `.venv/bin/python`(Windows는 `.venv\Scripts\python.exe`)을 고르면 된다.

### 6.2 `uv pip`: 기존 방식 그대로

프로젝트 관리 방식으로 바로 옮기기 어려우면 pip 명령 앞에 `uv`만 붙여도 된다.

```bash
uv venv                              # .venv 생성
uv pip install -r requirements.txt   # pip install과 같은 동작
uv pip freeze
```

기존 `requirements.txt` 프로젝트를 옮길 때는 `uv init --no-package` 뒤 `uv add -r requirements.txt`로 목록을 `pyproject.toml`에 옮긴다. 반대로 `requirements.txt`가 필요한 곳(오래된 배포 도구 등)에는 잠금 파일에서 만들어 준다.

```bash
uv export --no-dev --no-hashes
```

```text
# This file was autogenerated by uv via the following command:
#    uv export --no-dev --no-hashes
numpy==2.5.5
    # via pandas
pandas==3.1.2
    # via sales-report
pyarrow==26.0.1
    # via sales-report
python-dateutil==4.0.0
    # via pandas
tzdata==2026.6
    # via
    #   pandas
    #   python-dateutil
```

## 7. 왜 빠른가

같은 PC에서 Python 3.12 가상환경을 새로 만들고 `pandas`, `pyarrow`를 설치하는 시간을 한 번씩 쟀다(pip 25.0.1, uv 0.13.12). 이 측정 한 번의 결과라 네트워크 상태에 따라 달라진다.

| 경우 | pip (`venv` + `pip install`) | uv (`uv venv` + `uv pip install`) |
|---|---|---|
| 캐시 없음(`--no-cache-dir`, `--no-cache`) | 12.7초 | 6.4초 |
| 캐시에 이미 있음 | 6.9초 | **0.1초** |

캐시가 없을 때는 둘 다 약 50MB를 내려받는 시간이 대부분이라 차이가 두 배 정도다. **차이가 크게 벌어지는 것은 캐시가 있을 때**다. 이유는 다음과 같다.

| 이유 | 설명 |
|---|---|
| 전역 캐시 + 링크 | 패키지를 캐시(`~/.cache/uv`, Windows는 `%LOCALAPPDATA%\uv\cache`)에 한 번 풀어 두고, 가상환경에는 파일을 복사하지 않고 **하드링크나 복제(clone)** 로 연결한다. 프로젝트가 열 개여도 pandas는 디스크에 한 벌이다 |
| 병렬 처리 | 내려받기, 압축 풀기, 설치를 동시에 여러 개 진행한다 |
| 빠른 의존성 계산 | Rust로 짠 해석기가 필요한 메타데이터만 받아서 버전 조합을 계산한다 |
| 바이트코드 미리 컴파일 안 함 | pip은 설치하며 `.pyc`를 만들지만 uv는 처음 import할 때 만들게 둔다. 컨테이너 이미지처럼 첫 실행이 중요하면 `--compile-bytecode`를 준다 |

마지막 이유 때문에 설치 직후 가상환경 크기도 pip 쪽 260MB, uv 쪽 196MB로 달랐다.

캐시는 쓸수록 커진다(이 PC는 685MB). `uv cache prune`은 쓰지 않는 항목만, `uv cache clean`은 전부 지운다.

## 8. 비교

| | pip + venv | Poetry | conda | uv |
|---|---|---|---|---|
| 파이썬 설치 | 따로 | 따로 | 함께 | 함께 |
| 잠금 파일 | 없음(`freeze`로 대신) | `poetry.lock` | `environment.yml`(정확한 고정은 `conda-lock`) | `uv.lock`, 모든 플랫폼 |
| 패키지 출처 | PyPI | PyPI | conda-forge 등 | PyPI |
| 파이썬이 아닌 라이브러리(CUDA, GDAL, R 등) | 휠에 들어 있는 경우만 | 같음 | **설치 가능** | 휠에 들어 있는 경우만 |
| 속도 | 보통 | 느린 편 | 느린 편 | 빠름 |
| 표준 `pyproject.toml` | 해당 없음 | 자체 형식이 섞임(2.0부터 표준 지원) | 쓰지 않음 | 표준 그대로 |

대부분의 데이터 분석 패키지(pandas, polars, scikit-learn, PyTorch 등)는 PyPI 휠로 배포되므로 uv로 충분하다. GDAL처럼 C 라이브러리에 크게 의존하는 패키지나 R과 파이썬을 한 환경에 묶어야 할 때는 conda(또는 conda용 빠른 관리자 pixi)가 낫다.

## 9. 주의할 점

- **인터넷이 없는 환경**: 첫 `uv sync`는 패키지를 내려받는다. 망분리 환경이라면 인터넷이 되는 곳에서 휠을 받아 두고 `uv pip install --offline --find-links ./wheels`처럼 설치하거나 사내 미러(`UV_DEFAULT_INDEX`)를 지정한다([망분리 분석 환경](/posts/air-gapped-analysis-environment) 글).
- **가상환경 위치**: 기본은 프로젝트 안 `.venv`다. 외장 드라이브나 네트워크 드라이브처럼 작은 파일 읽기가 느린 곳이면 `UV_PROJECT_ENVIRONMENT`로 로컬 디스크에 둔다([외장 드라이브 .bat 글](/posts/portable-bat-uv)).
- **pip과 섞어 쓰지 않는다**: uv 프로젝트의 `.venv`에 `pip install`로 넣은 패키지는 잠금 파일에 기록되지 않고, 다음 `uv sync`에서 지워진다. 패키지는 `uv add`로 넣는다.
- **`uv.lock`은 손으로 고치지 않는다**: 충돌이 나면 `pyproject.toml`을 정리하고 `uv lock`으로 다시 만든다.

## 정리

1. 새 분석 프로젝트는 `uv init --no-package` → `uv add 패키지` → `uv run 스크립트.py`. 가상환경 활성화는 필요 없다.
2. **`pyproject.toml`은 허용 범위, `uv.lock`은 정확한 버전.** 둘 다 Git에 올리고 `.venv`는 올리지 않는다. 받는 사람은 `uv sync` 한 번이면 같은 환경이 된다.
3. 파이썬 버전은 `uv python pin`, 한 파일짜리 스크립트는 `uv add --script`, 명령줄 도구는 `uvx`.
4. 기존 pip 방식은 `uv pip`으로 그대로 빨라지고, `uv add -r requirements.txt`로 옮길 수 있다.
5. 파이썬이 아닌 라이브러리가 핵심이면 conda 계열을 쓴다.

## 참고자료

- [uv 공식 문서](https://docs.astral.sh/uv/)
- [uv - Working on projects](https://docs.astral.sh/uv/guides/projects/)
- [uv - Running scripts](https://docs.astral.sh/uv/guides/scripts/)
- [uv - Caching](https://docs.astral.sh/uv/concepts/cache/)
- [PEP 723 - Inline script metadata](https://peps.python.org/pep-0723/)
- [PEP 735 - Dependency Groups in pyproject.toml](https://peps.python.org/pep-0735/)
