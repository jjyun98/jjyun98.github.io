---
title: '외장 드라이브에서 바로 실행되는 파이썬 프로젝트: .bat 스크립트와 uv'
published: 2026-11-12
draft: false
description: '배치 파일이 어떤 형식이고 왜 쓰는지, 더블클릭하면 cmd.exe가 어떻게 한 줄씩 읽어 실행하는지를 정리하고, 그 원리로 외장 드라이브의 파이썬 프로젝트를 uv와 함께 어느 PC에서나 실행되게 만든다.'
series: '데이터 분석 환경'
seriesOrder: 5
tags: ['데이터 엔지니어링', 'Python']
---

대용량 데이터와 처리 코드를 외장 SSD에 담아 다른 Windows PC에서 돌려야 할 때가 있다. 이때 프로젝트 폴더에 `run.bat` 하나를 두면, 처음 꽂은 PC에서도 더블클릭 한 번으로 파이썬 준비부터 실행까지 끝난다. 이 글은 그 `.bat` 파일이 무엇이고 어떻게 실행되는지를 먼저 정리하고, 그 원리로 예제 스크립트를 한 줄씩 읽는다. uv 자체의 사용법은 [uv 정리](/posts/uv-python-package-manager)에 있다.

## 배치 파일은 어떤 형식인가

배치 파일(batch file)은 **명령 프롬프트(cmd.exe)에 칠 명령을 순서대로 적어 둔 텍스트 파일**이다. 컴파일하지 않고, 특별한 구조나 머리말도 없다. 메모장으로 열면 내용이 그대로 보이고, 한 줄이 명령 하나다.

```bat
@echo off
echo Hello
pause
```

위 세 줄을 `hello.bat`으로 저장하면 그대로 실행 가능한 프로그램이 된다. 명령 프롬프트 창에 세 줄을 하나씩 친 것과 결과가 같다. "배치"라는 이름도 여러 명령을 한 묶음(batch)으로 처리한다는 뜻이다.

| 항목 | 내용 |
|---|---|
| 확장자 | `.bat` 또는 `.cmd` |
| 실행기 | `cmd.exe` (Windows에 항상 들어 있는 명령 해석기) |
| 내용 | 텍스트. 한 줄에 명령 하나 |
| 기원 | MS-DOS의 `COMMAND.COM`용 `.bat`. `.cmd`는 Windows NT 계열에서 추가됐다 |

`.bat`과 `.cmd`는 지금은 둘 다 `cmd.exe`가 실행하고 문법도 같다. 차이는 `set` 같은 일부 내부 명령이 성공했을 때 종료 코드(`ERRORLEVEL`)를 0으로 되돌리느냐 정도다. `.cmd`는 되돌리고 `.bat`은 오류가 날 때만 바꾼다. 일반적인 실행 스크립트에서는 어느 쪽을 써도 된다.

## 왜 배치 파일을 쓰는가

다른 PC에서 "더블클릭하면 돈다"를 만들 수 있는 방법을 비교하면 배치 파일을 쓰는 이유가 드러난다.

| 방법 | 대상 PC에서 생기는 일 |
|---|---|
| 파이썬 스크립트(`.py`) 직접 실행 | 파이썬이 없으면 열리지 않는다. 있어도 버전과 패키지가 다르다 |
| PowerShell 스크립트(`.ps1`) | 더블클릭하면 기본으로 메모장이 열린다. 실행 정책이 기본적으로 스크립트 실행을 막는다 |
| 실행 파일(`.exe`)로 묶기 | 빌드 과정이 필요하고, 서명 없는 exe는 백신이나 SmartScreen에 걸리기 쉽다 |
| 배치 파일(`.bat`) | 모든 Windows에 `cmd.exe`가 있어서 아무것도 설치하지 않아도 더블클릭으로 실행된다 |

배치 파일은 문법이 불편하고 기능이 적다. 그래서 일을 직접 하기보다 **환경을 맞추고 진짜 프로그램을 부르는 얇은 시작 스크립트**로 쓰는 것이 알맞다. 이 글의 `run.bat`도 경로와 인코딩을 맞춘 뒤 uv를 부르는 일만 한다.

## 더블클릭하면 무슨 일이 일어나는가

![run.bat을 더블클릭하면 탐색기가 .bat 확장자 연결에 따라 cmd.exe를 띄우고, cmd.exe는 파일에서 한 줄 읽기, % 변수 펼치기, 실행을 반복한다. 실행 단계에서 cd·set·if·echo 같은 내부 명령은 cmd.exe가 직접 처리하고 uv.exe·python.exe 같은 외부 프로그램은 환경변수 복사본을 물려받은 자식 프로세스로 실행된다. 마지막 줄을 지나면 cmd.exe가 끝나 창이 닫힌다](./figures/fig-bat-exec.svg)

### 1. 탐색기가 cmd.exe를 띄운다

Windows는 확장자마다 "열 때 무엇을 실행할지"를 레지스트리에 연결해 둔다. `.bat`은 `batfile` 형식에 연결되어 있고, 이 형식의 열기 명령은 파일 자신을 실행하는 것이다. 배치 파일은 스스로 실행될 수 없는 텍스트이므로, Windows가 `cmd.exe`를 띄워 그 파일을 넘긴다. 명령 프롬프트에서 직접 쓰면 다음과 같다.

```bat
cmd.exe /c "E:\project\run.bat"
```

`/c`는 "주어진 일을 마치면 cmd.exe를 끝내라"는 뜻이다. 더블클릭했을 때 뜨는 검은 창이 바로 이 cmd.exe 프로세스이고, 스크립트가 끝나면 cmd.exe도 끝나서 **창이 곧바로 닫힌다**. 오류 메시지를 읽을 틈이 없으므로 끝에 `pause`를 둔다.

### 2. cmd.exe는 파일을 한 줄씩 읽는다

cmd.exe는 배치 파일을 미리 전부 읽어 두지 않는다. **한 줄을 읽고, 해석하고, 실행한 뒤 다음 줄을 읽는다.** 이 방식에서 몇 가지 성질이 나온다.

- **명령이 화면에 찍힌다.** cmd.exe는 기본적으로 실행할 줄을 먼저 화면에 보여 준다(echo). `@echo off`는 이후 줄의 표시를 끄고, 맨 앞의 `@`는 `echo off` 자신이 찍히는 것까지 막는다.
- **변수는 그 줄을 읽을 때 펼쳐진다.** `%VAR%`는 명령을 실행하기 직전, 줄을 해석하는 단계에서 값으로 바뀐다. 괄호로 묶은 블록은 블록 전체가 한 번에 해석되므로, 블록 안에서 바꾼 변수를 같은 블록에서 `%VAR%`로 읽으면 바뀌기 전 값이 나온다. 이때는 `setlocal EnableDelayedExpansion`을 켜고 `!VAR!`로 읽는다.
- **실행 중에 파일을 고치면 꼬인다.** cmd.exe는 "파일의 몇 번째 바이트까지 읽었는지"를 기억하고 다음 줄을 읽으러 간다. 실행 중에 앞부분을 고치면 엉뚱한 위치부터 읽는다.
- **글자를 현재 코드페이지로 읽는다.** cmd.exe는 파일의 바이트를 콘솔의 코드페이지에 따라 글자로 바꾼다. 한국어 Windows의 기본값은 CP949이므로 UTF-8로 저장한 한글은 깨진다. 이 문제는 아래 인코딩 절에서 다시 다룬다.

### 3. 내부 명령과 외부 프로그램

한 줄의 첫 단어가 명령이고, 명령에는 두 종류가 있다.

| 종류 | 예 | 처리 방식 |
|---|---|---|
| 내부 명령 | `cd`, `set`, `if`, `echo`, `pause` | cmd.exe 안에 들어 있는 기능이다. 따로 파일이 없다 |
| 외부 프로그램 | `uv.exe`, `python.exe`, `chcp.com` | 디스크의 실행 파일을 찾아 **자식 프로세스**로 띄우고, 끝날 때까지 기다린다 |

외부 프로그램은 현재 폴더에서 먼저 찾고, 없으면 환경변수 `PATH`의 폴더를 순서대로 뒤진다. 확장자를 생략해도 `PATHEXT`(`.COM;.EXE;.BAT;...`) 순서로 붙여 보며 찾는다. 그래서 `uv`라고만 써도 `uv.exe`가 실행된다.

자식 프로세스는 부모(cmd.exe)의 **환경변수 복사본**을 물려받는다. 배치 파일에서 `set PYTHONUTF8=1`을 하면 그 뒤에 띄운 uv와 파이썬이 이 값을 본다. 배치 파일로 실행 환경을 맞출 수 있는 것은 이 상속 덕분이다. 반대로 자식이 바꾼 환경변수는 부모에게 돌아오지 않는다.

### 4. 종료 코드

외부 프로그램이 끝나면 종료 코드(정수)를 남기고, cmd.exe는 이를 `ERRORLEVEL`에 담는다. 관례상 0이 성공, 0이 아니면 실패다.

```bat
python convert.py
if errorlevel 1 echo [ERROR] exit code %errorlevel%
```

`if errorlevel 1`은 "1과 같다"가 아니라 **"1 이상이다"**라는 뜻이다. `&&`(앞이 성공하면 실행)와 `||`(앞이 실패하면 실행)로도 같은 분기를 쓸 수 있다.

## 변수와 인자

### `set`과 따옴표

```bat
set NAME=value
echo %NAME%
```

`set`은 `=` 뒤의 글자를 **공백과 따옴표까지 그대로** 값으로 저장한다. `set NAME=value ` 처럼 줄 끝에 공백이 있으면 그 공백도 값에 들어간다. 이를 피하려면 `set "NAME=value"`처럼 전체를 따옴표로 감싼다. 이 형태에서는 따옴표가 값에 들어가지 않는다.

반대로 `set UV="E:\project\uv.exe"`처럼 쓰면 따옴표가 값의 일부가 된다. 나중에 `%UV% run`이라고 쓰면 `"E:\project\uv.exe" run`으로 펼쳐지므로, 경로에 공백이 있어도 명령 하나로 인식된다. 예제 스크립트는 이 성질을 일부러 이용한다.

### 변수의 수명

더블클릭으로 실행하면 cmd.exe가 스크립트와 함께 끝나므로 `set`한 값도 함께 사라진다. 하지만 이미 열린 명령 프롬프트에서 `run.bat`을 실행하면 같은 cmd.exe 안에서 돌기 때문에, 스크립트가 끝난 뒤에도 값이 그 창에 남는다. 맨 앞에 `setlocal`을 두면 스크립트에서 바꾼 환경변수와 현재 폴더가 끝날 때 원래대로 돌아간다.

### 인자와 `%~dp0`

| 표기 | 값 |
|---|---|
| `%0` | 배치 파일 자신의 경로 (실행한 방식에 따라 상대 경로일 수 있음) |
| `%1` ~ `%9` | 배치 파일에 넘긴 첫째~아홉째 인자 |
| `%*` | `%0`을 뺀 모든 인자 |
| `%~1` | 첫째 인자에서 감싼 따옴표를 뗀 값 |

`%~` 뒤에 글자를 붙이면 경로의 일부만 꺼낼 수 있다. `d`는 드라이브, `p`는 폴더, `n`은 파일 이름, `x`는 확장자, `f`는 전체 경로다. 따라서 `%~dp0`은 **배치 파일이 있는 드라이브와 폴더**이고, `E:\project\`처럼 끝에 `\`가 붙어 있다. 외장 드라이브가 어느 문자로 잡히든 이 값은 실제 위치를 가리킨다.

## 예제: 외장 드라이브용 run.bat

이제 위 원리로 실제 스크립트를 읽는다. CSV를 Parquet으로 바꾸는 `convert.py`를 외장 드라이브에서 실행하는 예다.

![외장 드라이브에는 run.bat, uv.exe, pyproject.toml과 uv.lock, 코드, 데이터를 두고, 대상 PC 로컬 디스크에는 첫 실행 때 uv가 가상환경과 파이썬·패키지 캐시를 만드는 구조](./figures/fig-bat-layout.svg)

코드, 데이터, 의존성 목록은 드라이브에 넣어 다니고, 파이썬과 가상환경은 대상 PC의 로컬 디스크에 그때그때 만든다.

```bat
@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
set UV_PROJECT_ENVIRONMENT=%LOCALAPPDATA%\myproject_venv
set UV=uv
if exist "%~dp0uv.exe" set UV="%~dp0uv.exe"
%UV% run --python 3.12 python convert.py --level 10 %*
if errorlevel 1 echo [ERROR] exit code %errorlevel%
pause
```

### 시작: `@echo off`, `setlocal`

명령이 화면에 찍히지 않게 하고, 스크립트가 바꾼 환경변수가 바깥 창에 남지 않게 한다.

### 경로: `cd /d "%~dp0"`

더블클릭하면 보통 현재 폴더가 배치 파일의 폴더로 잡히지만, 항상 그렇지는 않다. "관리자 권한으로 실행"하면 `C:\Windows\System32`에서 시작하고, 다른 폴더의 명령 프롬프트나 작업 스케줄러에서 부르면 그 위치에서 시작한다. 그래서 첫머리에서 현재 폴더를 배치 파일 위치로 직접 옮긴다.

- `cd`는 기본적으로 같은 드라이브 안에서만 이동한다. 현재 위치가 `C:`이고 목적지가 `E:`라면 `/d`를 붙여야 드라이브까지 바뀐다.
- 경로에 공백이 있을 수 있으므로 따옴표로 감싼다.

파이썬 코드도 같은 원칙으로 스크립트 파일 위치를 기준점으로 삼는다.

```python
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEF_SRC = HERE.parent / "원본데이터"
DEF_DST = HERE / "output"
```

### 인코딩: `chcp 65001`, `PYTHONUTF8`

| 설정 | 하는 일 |
|---|---|
| `chcp 65001` | 콘솔 코드페이지를 UTF-8(65001)로 바꾼다. `>nul`은 안내 문구를 버린다 |
| `PYTHONUTF8=1` | 파이썬의 UTF-8 모드(PEP 540, 3.7부터)를 켠다. 로케일과 상관없이 `open()`의 기본 인코딩과 표준 입출력이 UTF-8이 된다 |
| `PYTHONIOENCODING=utf-8` | 표준 입출력 인코딩을 명시한다. UTF-8 모드와 겹치지만 함께 두면 확실하다 |

`chcp`는 콘솔 창의 설정이고, `PYTHONUTF8`은 환경변수로 자식 프로세스인 파이썬에 전달되는 설정이다. `PYTHONUTF8`이 없으면 한국어 Windows에서 `open(path)`는 파일을 CP949로 열어서, UTF-8 파일을 읽을 때 `UnicodeDecodeError`가 난다.

> **주의** 배치 파일 자체에는 한글을 넣지 않는다. cmd.exe는 줄을 읽을 때의 코드페이지로 글자를 해석하므로, `chcp`가 실행되기 전 줄은 CP949로 읽힌다. 같은 이유로 파일을 **BOM 없는** 형식으로 저장한다. UTF-8 BOM이 붙으면 첫 줄 앞에 보이지 않는 바이트가 끼어 `@echo off`를 명령으로 인식하지 못한다. 줄바꿈도 Windows 방식(CRLF)으로 둔다. Git을 쓴다면 `.gitattributes`에 `*.bat text eol=crlf`를 적어 두면 된다.

### 실행기 선택: `if exist ... set UV=...`

```bat
set UV=uv
if exist "%~dp0uv.exe" set UV="%~dp0uv.exe"
```

기본값은 `PATH`에서 찾는 `uv`이고, 배치 파일 옆에 `uv.exe`가 있으면 따옴표를 포함한 전체 경로로 덮어쓴다. 동봉한 uv가 우선이므로 어느 PC에서나 같은 버전이 돈다.

### 가상환경 위치: `UV_PROJECT_ENVIRONMENT`

uv는 기본적으로 프로젝트 폴더 안에 `.venv`를 만든다. 이 환경변수로 위치를 `C:\Users\<사용자>\AppData\Local\myproject_venv`로 옮긴다. 가상환경을 외장 드라이브에 두지 않는 이유는 다음과 같다.

| 외장 드라이브에 두면 | 이유 |
|---|---|
| 느리다 | 가상환경은 작은 파일 수천~수만 개다. 외장 드라이브는 작은 파일을 여기저기 여는 데 약하다 |
| 깨질 수 있다 | exFAT·FAT32는 링크와 권한 정보를 지원하지 않아 가상환경 생성에 문제가 생길 수 있다 |
| 의미가 없다 | 가상환경은 그 PC의 파이썬 경로에 묶여 있어 다른 PC에서는 어차피 다시 만들어야 한다 |

### 실행: `uv run`과 `%*`

`%UV%`가 펼쳐져 uv가 자식 프로세스로 실행되고, 앞에서 `set`한 환경변수를 모두 물려받는다. `uv run`은 대상 PC에 Python 3.12가 없으면 내려받고, 가상환경을 만든 뒤 `uv.lock`에 적힌 버전 그대로 패키지를 설치하고 `convert.py`를 실행한다. 두 번째부터는 환경이 맞는지 확인만 한다.

`%*`는 배치 파일에 붙인 인자를 그대로 넘긴다. `run.bat --months 202401 --workers 2`라고 실행하면 그 인자가 `convert.py`로 간다. 더블클릭하면 인자가 없으므로 앞에 고정한 `--level 10`만 쓰인다.

> **주의** 첫 실행에는 파이썬과 패키지를 내려받으므로 인터넷이 필요하다. [망분리 환경](/posts/air-gapped-analysis-environment)처럼 인터넷이 없는 곳에서는 이 방식을 그대로 쓸 수 없다.

### 마무리: 종료 코드와 `pause`

파이썬의 종료 코드가 uv를 거쳐 `ERRORLEVEL`에 담기므로, 실패하면 코드 번호를 찍는다. `pause`는 성공이든 실패든 창이 닫히기 전에 키 입력을 기다려서 로그를 읽을 수 있게 한다.

## 정리

| 원리 | 스크립트에서 쓰인 곳 |
|---|---|
| 배치 파일은 cmd.exe가 실행하는 명령 목록이고, 끝나면 창이 닫힌다 | 마지막 `pause` |
| 한 줄씩 읽고, 실행할 줄을 화면에 찍는다 | `@echo off` |
| 줄을 읽을 때의 코드페이지로 글자를 해석한다 | 배치 파일에 한글을 넣지 않음, `chcp 65001` |
| 시작 폴더는 실행 방식에 따라 다르다 | `cd /d "%~dp0"` |
| `set`은 따옴표까지 값으로 저장한다 | `set UV="%~dp0uv.exe"` |
| 외부 프로그램은 환경변수 복사본을 물려받는다 | `PYTHONUTF8`, `UV_PROJECT_ENVIRONMENT` |
| 외부 프로그램의 종료 코드는 `ERRORLEVEL`에 남는다 | `if errorlevel 1` |

## 참고자료

- [Microsoft Learn: cmd](https://learn.microsoft.com/windows-server/administration/windows-commands/cmd)
- [Microsoft Learn: call (배치 인자와 `%~` 수정자)](https://learn.microsoft.com/windows-server/administration/windows-commands/call)
- [Microsoft Learn: setlocal](https://learn.microsoft.com/windows-server/administration/windows-commands/setlocal)
- [PEP 540: Add a new UTF-8 Mode](https://peps.python.org/pep-0540/)
- [uv 공식 문서](https://docs.astral.sh/uv/)
