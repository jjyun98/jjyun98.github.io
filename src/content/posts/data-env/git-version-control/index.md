---
title: 'Git 정리: add, commit, push와 브랜치, 되돌리기'
published: 2026-12-17
draft: false
description: 'Git의 작업 폴더, 스테이징 영역, 로컬 저장소, 원격 저장소 네 곳과 add, commit, push, fetch, pull의 관계, diff와 log로 변경 확인하기, .gitignore로 데이터와 비밀 빼기, 브랜치와 병합 충돌 해결, push 거절과 pull --rebase, restore·amend·revert·reset으로 되돌리기를 실습 저장소에서 직접 실행한 출력과 함께 정리했다.'
series: '데이터 분석 환경'
seriesOrder: 14
tags: ['데이터 엔지니어링']
---

분석 코드를 `analysis_final.R`, `analysis_final2.R`, `analysis_진짜최종.R`로 쌓아 본 적이 있다면 버전 관리가 필요한 상황을 이미 겪은 것이다. Git은 파일을 복사해 두는 대신 **변경 이력을 기록**한다. 언제 무엇을 왜 바꿨는지 남고, 예전 상태로 언제든 돌아갈 수 있고, 여러 사람이 같은 코드를 나눠 고칠 수 있다.

이 글은 Git의 네 영역(작업 폴더, 스테이징 영역, 로컬 저장소, 원격 저장소)을 중심으로, 매일 쓰는 명령과 막혔을 때 쓰는 명령을 정리한다. 예제는 R 매출 분석 프로젝트 하나를 처음 만드는 데서 시작해 브랜치 병합과 되돌리기까지 이어진다.

출력은 macOS에서 Git 2.54로 실행한 결과다. 원격 저장소는 GitHub 대신 같은 컴퓨터에 만든 빈 저장소(`remote.git`)를 썼고, 출력의 경로는 줄여 적었다. 커밋 해시는 실행할 때마다 다르다.

## 1. Git과 GitHub

| 이름 | 무엇인가 | 비슷한 것 |
|---|---|---|
| Git | 내 컴퓨터에서 도는 버전 관리 프로그램 | 이력이 남는 저장 기능 |
| GitHub | Git 저장소를 올려 두고 공유하는 웹 서비스 | Git 저장소용 클라우드 드라이브 |
| GitLab, Bitbucket | GitHub와 같은 역할의 다른 서비스 | |

Git은 인터넷 없이도 모든 기능이 동작한다. 커밋, 이력 조회, 브랜치, 되돌리기는 전부 내 컴퓨터 안에서 일어나고, GitHub는 그 기록을 **주고받는 곳**일 뿐이다. 그래서 망분리 환경([망분리 분석 환경](/posts/air-gapped-analysis-environment))처럼 외부와 끊긴 곳에서도 Git은 그대로 쓸 수 있다.

Git이 기록하는 단위는 **커밋(commit)이다**. 커밋은 그 순간 프로젝트 전체의 스냅샷이고, 작성자, 시각, 메시지, 직전 커밋을 함께 가진다. 직전 커밋을 가리키기 때문에 커밋들은 사슬처럼 이어지고, 이 사슬이 곧 이력이다.

## 2. 네 영역과 명령의 흐름

Git을 처음 쓸 때 가장 헷갈리는 것은 "커밋했는데 왜 GitHub에 없지?", "파일을 고쳤는데 왜 커밋에 안 들어갔지?" 같은 것이다. 파일이 놓이는 곳이 넷이라는 것을 알면 풀린다.

![Git의 네 영역과 명령](./figures/fig-git-areas.svg)

| 영역 | 무엇인가 | 들어가는 명령 |
|---|---|---|
| 작업 폴더(working tree) | 지금 편집기로 열어 고치는 파일 | 파일 수정 |
| 스테이징 영역(staging area, index) | 다음 커밋에 넣기로 고른 변경 | `git add` |
| 로컬 저장소(local repository) | 내 컴퓨터의 `.git` 폴더에 쌓인 커밋 | `git commit` |
| 원격 저장소(remote repository) | GitHub 같은 서버의 저장소 | `git push` |

흐름은 **고치고 → `add`로 고르고 → `commit`으로 기록하고 → `push`로 올린다.** 반대 방향은 `fetch`(원격의 새 커밋을 받아 오기만)와 `pull`(받아 와서 내 작업 폴더까지 갱신)이다.

`add`와 `commit`은 내 컴퓨터 안의 일이라 아무도 모른다. `push`를 해야 비로소 다른 사람과 GitHub에 보인다. 커밋을 여러 번 해 두고 푸시는 한 번에 해도 되고, 푸시 전까지는 커밋을 고치거나 합치기도 쉽다(8절).

스테이징 영역이 따로 있는 이유는 **커밋을 의도대로 나누기** 위해서다. 버그 수정과 새 기능을 한꺼번에 고쳤어도 파일별로 `add`해서 커밋 두 개로 나눌 수 있다. 나중에 이력을 볼 때도, 하나만 되돌릴 때도 이게 편하다.

## 3. 처음 설정

설치 후 한 번만 이름과 이메일을 정한다. 커밋마다 작성자로 기록된다.

```bash
git config --global user.name "분석가"
git config --global user.email "analyst@example.com"
git config --global init.defaultBranch main
```

`--global`은 내 계정 전체(`~/.gitconfig`)에 적는다는 뜻이다. 회사 저장소만 다른 이메일을 쓰려면 그 저장소 안에서 `--global` 없이 다시 설정한다. 세 번째 줄은 새 저장소의 기본 브랜치 이름을 `main`으로 정한다. 예전 기본값은 `master`였다.

Windows와 macOS·리눅스가 섞인 팀이라면 줄바꿈 설정(`core.autocrlf`)도 맞춰야 한다. 이유와 설정은 [CRLF와 LF](/posts/crlf-lf-csv-parsing)에 정리했다.

GitHub에 푸시하려면 인증이 필요하다. 2021년부터 GitHub는 비밀번호로 푸시하는 것을 막았다. HTTPS를 쓰면 GitHub CLI(`gh auth login`)나 개인 액세스 토큰으로, SSH를 쓰면 SSH 키로 인증한다. 토큰이 무엇인지는 [API 입문](/posts/api-for-data-analysts)의 인증 절과 같다.

## 4. 저장소 만들고 첫 커밋

### 4.1 `git init`과 `git status`

빈 폴더에 분석 스크립트, README, 자료 파일을 두고 `git init`으로 저장소를 만든다.

```bash
mkdir sales-report && cd sales-report
git init
```

```text
Initialized empty Git repository in .../sales-report/.git/
```

`.git`이라는 숨은 폴더가 생긴다. 이력은 전부 여기에 들어 있고, 이 폴더를 지우면 이력도 사라진다(파일은 남는다). 이제 `git status`로 상태를 본다. Git에서 가장 자주 치는 명령이다.

```text
On branch main

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	README.md
	analysis.R
	data/

nothing added to commit but untracked files present (use "git add" to track)
```

**Untracked**는 Git이 아직 한 번도 기록하지 않은 파일이다. 그런데 `data/` 폴더의 매출 자료는 올리면 안 된다. 용량이 크고, 개인정보가 있을 수 있고, 코드로 다시 만들 수 있는 경우가 많다.

### 4.2 `.gitignore`

`.gitignore` 파일에 적은 경로는 Git이 무시한다.

```text
data/
.Rhistory
.env
```

```text
On branch main

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	.gitignore
	README.md
	analysis.R

nothing added to commit but untracked files present (use "git add" to track)
```

`data/`가 목록에서 빠졌다. 어떤 파일이 왜 무시되는지는 `git check-ignore -v`로 확인한다.

```bash
git check-ignore -v data/sales.csv
```

```text
.gitignore:1:data/	data/sales.csv
```

`.gitignore` 1번째 줄 `data/` 때문이라는 뜻이다. 분석 프로젝트에서 흔히 빼는 것은 이렇다.

| 대상 | 예 | 이유 |
|---|---|---|
| 원자료, 중간 산출물 | `data/`, `*.parquet`, `*.rds` | 용량, 개인정보, 다시 만들 수 있음 |
| 비밀 | `.env`, `credentials.json`, API 키 | 한 번 올라가면 이력에 남는다(9절) |
| 환경 | `.venv/`, `node_modules/`, `renv/library/` | 잠금 파일로 다시 만든다 |
| 편집기·OS 찌꺼기 | `.Rhistory`, `.RData`, `.ipynb_checkpoints/`, `.DS_Store` | 사람마다 다름 |

환경 폴더는 빼되 **잠금 파일은 올린다.** `uv.lock`, `package-lock.json`, `renv.lock`이 있어야 다른 사람이 같은 버전을 설치할 수 있다([uv 정리](/posts/uv-python-package-manager), [npm 정리](/posts/npm-node-package-manager)).

### 4.3 `git add`와 `git commit`

```bash
git add .
git status
```

```text
On branch main

No commits yet

Changes to be committed:
  (use "git rm --cached <file>..." to unstage)
	new file:   .gitignore
	new file:   README.md
	new file:   analysis.R
```

`git add .`은 현재 폴더 아래의 변경을 모두 스테이징한다. 파일 이름을 주면 그것만 고른다. 세 파일이 **Changes to be committed**, 곧 스테이징 영역에 올라갔다. 이제 커밋한다.

```bash
git commit -m "매출 분석 스크립트 추가"
```

```text
[main (root-commit) 7d6919a] 매출 분석 스크립트 추가
 3 files changed, 7 insertions(+)
 create mode 100644 .gitignore
 create mode 100644 README.md
 create mode 100644 analysis.R
```

`7d6919a`가 이 커밋의 이름(해시 앞 7자리)이다. `-m` 없이 `git commit`만 치면 편집기가 열려 메시지를 길게 쓸 수 있다. 메시지는 **무엇을 왜 바꿨는지** 한 줄로 쓴다. "수정", "update"는 나중에 아무 정보도 주지 않는다.

## 5. 변경 확인: `diff`와 `log`

### 5.1 `git diff`

스크립트를 월 합계 계산으로 바꾸고 README에 실행 방법을 더했다. 아직 `add`하지 않았다.

```text
On branch main
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	modified:   README.md
	modified:   analysis.R

no changes added to commit (use "git add" and/or "git commit -a")
```

무엇이 바뀌었는지는 `git diff`로 본다.

```bash
git diff analysis.R
```

```diff
diff --git a/analysis.R b/analysis.R
index 337491e..5f73d14 100644
--- a/analysis.R
+++ b/analysis.R
@@ -1,3 +1,4 @@
 library(readr)
+library(dplyr)
 sales <- read_csv("data/sales.csv")
-summary(sales)
+sales |> summarise(total = sum(sales))
```

`+`는 더한 줄, `-`는 지운 줄이다. `@@ -1,3 +1,4 @@`는 원래 1번째 줄부터 3줄이 새 파일에서 1번째 줄부터 4줄이 됐다는 뜻이다. 이번에는 `analysis.R`만 `add`해 보자.

```bash
git add analysis.R
git status -s
```

```text
 M README.md
M  analysis.R
```

`-s`(short)는 상태를 두 글자로 보여 준다. **왼쪽 글자는 스테이징 영역, 오른쪽 글자는 작업 폴더**의 상태다. `M `(왼쪽)은 스테이징됨, ` M`(오른쪽)은 고쳤지만 아직 `add` 안 함이다. 같은 파일을 `add`한 뒤 또 고치면 `MM`이 된다.

`git diff`는 작업 폴더와 스테이징 영역의 차이만 보여 준다. 이미 `add`한 변경은 `git diff --staged`로 본다. 커밋 직전에 "무엇이 들어가는지" 확인하는 명령이다.

| 명령 | 비교 대상 |
|---|---|
| `git diff` | 작업 폴더 ↔ 스테이징 영역 (`add` 안 한 변경) |
| `git diff --staged` | 스테이징 영역 ↔ 마지막 커밋 (커밋될 변경) |
| `git diff HEAD` | 작업 폴더 ↔ 마지막 커밋 (둘 다) |
| `git diff 7d6919a 050bf83` | 두 커밋 사이 |

`HEAD`는 "지금 내가 있는 커밋"을 가리키는 이름이다. `HEAD~1`은 그 하나 전, `HEAD~2`는 둘 전이다.

### 5.2 `git log`

두 변경을 각각 커밋한 뒤 이력을 본다.

```bash
git log --oneline
```

```text
9eae534 README에 실행 방법 추가
050bf83 월 합계 계산으로 변경
7d6919a 매출 분석 스크립트 추가
```

최신 커밋이 위에 온다. `--oneline` 없이 치면 작성자와 시각까지 나온다.

```bash
git log -1 --stat
```

```text
commit 9eae5348f31eef6c9c3a063e953dcb4499ab12ca
Author: 분석가 <analyst@example.com>
Date:   Tue Dec 15 11:30:00 2026 +0900

    README에 실행 방법 추가

 README.md | 2 ++
 1 file changed, 2 insertions(+)
```

분석 작업에서 쓸모 있는 조회 두 가지가 있다(아래 출력은 실습을 7절까지 진행한 뒤의 것이다). 파일 하나의 이력만 보려면 `--` 뒤에 경로를 준다. 예전 커밋의 파일 내용은 `git show 커밋:경로`로 꺼낸다. 파일을 되돌리지 않고 보기만 한다.

```bash
git log --oneline -- analysis.R
git show 7d6919a:analysis.R
```

```text
027c963 Merge branch 'by-region'
39d8279 평균도 계산
0d22861 지역별 합계로 변경
050bf83 월 합계 계산으로 변경
7d6919a 매출 분석 스크립트 추가
```

```text
library(readr)
sales <- read_csv("data/sales.csv")
summary(sales)
```

"지난달 보고서 숫자는 어떤 코드로 냈지?"라는 질문에 답하는 방법이다. 보고서를 낼 때 커밋 해시를 함께 적어 두면 같은 코드를 정확히 다시 찾을 수 있다.

## 6. 원격 저장소: `push`, `fetch`, `pull`

### 6.1 연결하고 올리기

GitHub에서 빈 저장소를 만들면 주소를 준다. 이 주소를 `origin`이라는 이름으로 등록하고 푸시한다. `origin`은 관례적인 이름일 뿐 특별한 의미는 없다.

```bash
git remote add origin https://github.com/<사용자>/sales-report.git
git push -u origin main
```

```text
To .../remote.git
 * [new branch]      main -> main
branch 'main' set up to track 'origin/main'.
```

`-u`는 내 `main`이 원격의 `main`(`origin/main`)을 따라가도록 묶는다. 한 번 묶어 두면 이후에는 `git push`, `git pull`만 쳐도 된다. `git status`도 원격과 비교한 결과를 함께 알려 준다.

```text
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
```

이미 있는 저장소를 받을 때는 `git clone 주소`를 쓴다. 폴더를 만들고, 전체 이력을 받고, `origin` 등록과 브랜치 연결까지 한 번에 한다.

### 6.2 `fetch`와 `pull`

동료가 저장소를 `clone`해서 그래프 스크립트를 추가하고 푸시했다. 내 쪽에서 `git fetch`를 하면 원격의 새 커밋을 받아 온다.

```text
From .../remote
   9eae534..4813023  main       -> origin/main
```

```text
On branch main
Your branch is behind 'origin/main' by 1 commit, and can be fast-forwarded.
  (use "git pull" to update your local branch)

nothing to commit, working tree clean
```

`fetch`는 `origin/main`만 갱신하고 **내 `main`과 작업 폴더는 건드리지 않는다.** 그래서 받아 온 것을 먼저 살펴볼 수 있다.

```bash
git log --oneline main..origin/main
```

```text
4813023 그래프 스크립트 추가
```

`main..origin/main`은 "`origin/main`에는 있고 `main`에는 없는 커밋"이다. 확인했으면 `git pull`로 합친다.

```text
Updating 9eae534..4813023
Fast-forward
 plot.R | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 plot.R
```

**Fast-forward**는 내 쪽에 새 커밋이 없어서 `main`을 앞으로 당기기만 하면 되는 경우다. 합칠 것이 없으니 충돌도 없다. `pull`은 `fetch` 다음에 병합을 붙인 명령이다.

### 6.3 푸시가 거절될 때

둘 다 새 커밋을 만들면 사정이 다르다. 동료가 그래프 틀을 푸시한 사이에 내가 README를 고쳐 커밋하고 푸시하면 거절된다.

```text
To .../remote.git
 ! [rejected]        main -> main (fetch first)
error: failed to push some refs to '.../remote.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally. This is usually caused by another repository pushing to
hint: the same ref. If you want to integrate the remote changes, use
hint: 'git pull' before pushing again.
```

원격에 내가 모르는 커밋이 있으니 먼저 받아서 합치라는 뜻이다. 그런데 `git pull`도 바로 되지 않는다.

```text
hint: You have divergent branches and need to specify how to reconcile them.
hint: You can do so by running one of the following commands sometime before
hint: your next pull:
hint:
hint:   git config pull.rebase false  # merge
hint:   git config pull.rebase true   # rebase
hint:   git config pull.ff only       # fast-forward only
...
fatal: Need to specify how to reconcile divergent branches.
```

양쪽이 갈라졌을 때 합치는 방법이 둘이라, 어느 쪽인지 정하라는 것이다.

| 방법 | 하는 일 | 이력 |
|---|---|---|
| merge (`pull.rebase false`) | 두 갈래를 병합 커밋으로 묶는다 | 갈라졌다 합쳐진 모양이 남는다 |
| rebase (`pull.rebase true`) | 내 커밋을 원격 최신 커밋 뒤로 옮겨 다시 쌓는다 | 한 줄로 곧다 |
| fast-forward only (`pull.ff only`) | 당기기만 되는 경우에만 받고, 갈라졌으면 멈춘다 | |

혼자 또는 작은 팀에서 같은 브랜치를 쓸 때는 rebase가 깔끔하다. 아직 푸시하지 않은 내 커밋만 옮기는 것이라 안전하다.

```bash
git pull --rebase
git log --oneline -3
```

```text
Successfully rebased and updated refs/heads/main.
```

```text
180ee91 README에 자료 위치
381f249 그래프 틀
cff767b 입력 템플릿 추가
```

내 커밋이 동료 커밋 뒤로 옮겨졌다. 이제 푸시가 통과한다. 매번 고르기 싫으면 `git config --global pull.rebase true`로 기본값을 정해 둔다.

## 7. 브랜치와 병합

### 7.1 브랜치 만들기

**브랜치(branch)는 커밋 하나를 가리키는 이름표**다. `main`도 브랜치이고, 새 커밋을 만들면 이름표가 그 커밋으로 따라 움직인다. 새 브랜치를 만들면 지금 커밋에서 갈라져 따로 작업할 수 있다. 결과가 마음에 들면 합치고, 아니면 버린다.

지역별 합계를 시험해 보려고 브랜치를 만든다.

```bash
git switch -c by-region
```

```text
Switched to a new branch 'by-region'
```

`switch -c`는 브랜치를 만들고(`create`) 그리로 옮긴다. 예전 문서에는 `git checkout -b`로 적혀 있는데 같은 일이다. `checkout`은 브랜치 이동과 파일 되돌리기를 함께 맡아 헷갈렸기 때문에, Git 2.23부터 `switch`(브랜치)와 `restore`(파일)로 나뉘었다.

이 브랜치에서 지역별 합계로 바꿔 커밋하고, `main`으로 돌아와 평균을 더하는 커밋을 따로 만들었다. 두 갈래가 생겼다.

```bash
git log --oneline --graph --all
```

```text
* 39d8279 평균도 계산
| * 0d22861 지역별 합계로 변경
|/  
* 4813023 그래프 스크립트 추가
* 9eae534 README에 실행 방법 추가
* 050bf83 월 합계 계산으로 변경
* 7d6919a 매출 분석 스크립트 추가
```

### 7.2 병합과 충돌

`main`에서 `by-region`을 합친다.

```bash
git merge by-region
```

```text
Auto-merging analysis.R
CONFLICT (content): Merge conflict in analysis.R
Automatic merge failed; fix conflicts and then commit the result.
```

두 브랜치가 **같은 파일의 같은 줄**을 다르게 고쳐서 Git이 어느 쪽을 택할지 모른다. 다른 줄이나 다른 파일이었다면 자동으로 합쳤을 것이다. 충돌난 파일을 열면 표시가 들어 있다.

```r
library(readr)
library(dplyr)
sales <- read_csv("data/sales.csv")
<<<<<<< HEAD
sales |> summarise(total = sum(sales), mean = mean(sales))
=======
sales |> group_by(region) |> summarise(total = sum(sales))
>>>>>>> by-region
```

`<<<<<<< HEAD`부터 `=======`까지가 내 쪽(`main`), 그 아래부터 `>>>>>>>`까지가 합치려는 쪽(`by-region`)이다. 해결은 **파일을 원하는 최종 모습으로 직접 고치고 표시 세 줄을 지우는 것**이다. 여기서는 둘 다 살려서 지역별 합계와 평균을 함께 낸다.

```r
sales |> group_by(region) |> summarise(total = sum(sales), mean = mean(sales))
```

고친 파일을 `add`하면 해결됐다는 표시가 되고, `commit`하면 병합이 끝난다. 중간에 포기하려면 `git merge --abort`로 병합 전으로 돌아간다.

```bash
git add analysis.R
git commit --no-edit
git log --oneline --graph -6
```

```text
*   027c963 Merge branch 'by-region'
|\  
| * 0d22861 지역별 합계로 변경
* | 39d8279 평균도 계산
|/  
* 4813023 그래프 스크립트 추가
* 9eae534 README에 실행 방법 추가
```

![브랜치가 갈라졌다가 병합 커밋으로 합쳐진 이력](./figures/fig-git-branch.svg)

병합 커밋 `027c963`은 부모가 둘이다. 다 쓴 브랜치는 `git branch -d by-region`으로 지운다. 이름표만 지우는 것이라 커밋은 `main`의 이력에 그대로 남는다.

### 7.3 GitHub의 Pull Request

여럿이 일할 때는 브랜치를 내 컴퓨터에서 병합하지 않고 **원격에 브랜치째 푸시한 뒤 GitHub에서 Pull Request(PR)를 연다.** PR은 "이 브랜치를 `main`에 합쳐 달라"는 요청이다. 동료가 변경을 줄 단위로 읽고 의견을 남기고, 자동 검사가 돌고, 승인되면 GitHub에서 병합 버튼을 누른다. 혼자 쓰는 저장소라면 이 블로그처럼 `main`에 바로 커밋하고 푸시해도 된다.

## 8. 되돌리기

무엇을 되돌리느냐에 따라 명령이 다르다. 기준은 **그 변경이 어느 영역에 있는가**, 그리고 **이미 푸시했는가**다.

| 상황 | 명령 | 결과 |
|---|---|---|
| 작업 폴더의 변경을 버림 | `git restore 파일` | 마지막 커밋 상태로. 되살릴 수 없다 |
| `add`를 취소 | `git restore --staged 파일` | 변경은 작업 폴더에 남는다 |
| 방금 한 커밋의 메시지·내용 수정 | `git commit --amend` | 마지막 커밋을 새 커밋으로 바꾼다 |
| 푸시한 커밋을 취소 | `git revert 커밋` | 반대 변경을 새 커밋으로 더한다 |
| 푸시 전 커밋을 취소 | `git reset --soft HEAD~1` | 커밋만 없애고 변경은 스테이징에 남는다 |
| 커밋 이후 변경을 모두 버림 | `git reset --hard 커밋` | 작업 폴더까지 그 커밋 상태로. 되살릴 수 없다 |

### 8.1 아직 커밋하지 않은 변경

스크립트에 잘못된 줄을 넣었다면 `git restore`로 마지막 커밋 상태로 되돌린다.

```bash
git restore analysis.R
git status -s
```

출력이 없으면 깨끗하다는 뜻이다. `add`까지 했다면 먼저 `--staged`로 스테이징을 취소한다. 상태가 `M `에서 ` M`으로 바뀌는 것을 볼 수 있다.

```text
$ git status -s
M  README.md
$ git restore --staged README.md
$ git status -s
 M README.md
```

`git restore 파일`과 `git reset --hard`는 **커밋하지 않은 변경을 지운다.** Git은 커밋된 것만 기억하므로 이렇게 지운 내용은 Git으로 되살릴 수 없다. 확신이 없으면 `git stash`로 변경을 잠시 치워 두는 편이 안전하다(`git stash pop`으로 다시 꺼낸다).

### 8.2 커밋한 뒤

방금 커밋의 메시지를 잘못 썼으면 `--amend`로 고친다.

```bash
git commit --amend -m "입력 템플릿 추가"
```

```text
[main cff767b] 입력 템플릿 추가
 Date: Tue Dec 15 15:30:00 2026 +0900
 1 file changed, 1 insertion(+)
 create mode 100644 template.csv
```

빠뜨린 파일이 있으면 `add`한 뒤 `git commit --amend --no-edit`으로 마지막 커밋에 끼워 넣는다. `--amend`는 커밋을 **고치는 게 아니라 새 커밋으로 바꿔치기**한다. 해시가 바뀌는 이유다.

이미 푸시한 커밋을 취소할 때는 `revert`를 쓴다. 지난 이력은 그대로 두고, 그 커밋을 거꾸로 적용한 새 커밋을 만든다.

```bash
git revert HEAD
git log --oneline -3
```

```text
[main 497ceb7] Revert "입력 템플릿 추가"
 Date: Tue Dec 15 15:30:00 2026 +0900
 1 file changed, 1 deletion(-)
 delete mode 100644 template.csv
```

```text
497ceb7 Revert "입력 템플릿 추가"
cff767b 입력 템플릿 추가
027c963 Merge branch 'by-region'
```

푸시하기 전이라면 `reset`으로 커밋 자체를 없앨 수 있다. `--soft`는 커밋만 없애고 변경은 스테이징 영역에 남긴다. 방금 만든 revert 커밋을 이렇게 지우면 그 변경(`template.csv` 삭제)이 스테이징된 채로 남는다.

```text
$ git reset --soft HEAD~1
$ git status -s
D  template.csv
```

여기서 `git reset --hard HEAD`를 치면 스테이징과 작업 폴더의 변경까지 모두 버리고 `HEAD` 상태로 돌아간다.

```text
HEAD is now at cff767b 입력 템플릿 추가
```

### 8.3 푸시한 이력은 고치지 않는다

`amend`, `reset`, `rebase`는 커밋을 바꾸거나 없앤다. 내 컴퓨터에만 있는 커밋이라면 문제없다. 하지만 **이미 푸시해서 다른 사람이 받아 간 커밋**을 바꾸면 내 이력과 그 사람의 이력이 어긋난다. 이 상태로 푸시하면 6.3절처럼 거절되고, 이를 `git push --force`로 밀어붙이면 원격에서 동료의 커밋이 사라질 수 있다.

그래서 규칙은 하나다. **푸시한 커밋은 `revert`로 취소하고, 푸시 전 커밋만 `amend`, `reset`, `rebase`로 다듬는다.** 6.3절의 `pull --rebase`가 안전한 것도 아직 푸시하지 않은 내 커밋만 옮기기 때문이다.

실수로 `reset --hard`를 해서 커밋을 잃었다면 `git reflog`를 본다. `HEAD`가 거쳐 간 커밋을 기록해 두는 곳이라, 지워진 것처럼 보이는 커밋의 해시를 찾아 `git reset --hard 해시`로 돌아갈 수 있다. 커밋된 적 있는 것은 거의 항상 되살릴 수 있다.

## 9. 분석 프로젝트에서 조심할 것

### 9.1 실수로 올린 파일

자료 파일을 `.gitignore`에 넣기 전에 커밋해 버렸다면, `.gitignore`에 추가하는 것만으로는 빠지지 않는다. 이미 추적 중인 파일은 계속 추적하기 때문이다. `git rm --cached`로 추적만 끊는다.

```bash
echo 'users.csv' >> .gitignore
git rm --cached users.csv
git status -s
```

```text
rm 'users.csv'
 M .gitignore
D  users.csv
```

`--cached`는 저장소에서만 지우고 내 컴퓨터의 파일은 남긴다. 이걸 커밋하면 이후 버전에서는 빠진다. 하지만 **이전 커밋에는 여전히 들어 있다.** 이력 어디에서든 `git show`로 꺼낼 수 있다.

비밀번호나 API 키를 푸시했다면 이력을 지우는 것보다 **키를 먼저 폐기하고 새로 발급**하는 것이 우선이다. 공개 저장소는 푸시 몇 분 안에 자동 수집기가 긁어 간다. 이력에서 완전히 지우려면 `git filter-repo` 같은 도구로 이력을 다시 써야 하고, 그건 8.3절의 "푸시한 이력 고치기"라 팀 전체가 다시 받아야 한다. 처음부터 `.env`를 `.gitignore`에 넣는 것이 가장 싸다.

### 9.2 큰 파일과 자료

Git은 파일 버전마다 전체 내용을 저장한다. 텍스트 코드는 압축이 잘 되지만, 100MB짜리 CSV를 열 번 고쳐 커밋하면 `.git` 폴더가 그만큼 커지고 `clone`이 느려진다. GitHub는 100MB가 넘는 파일의 푸시를 거절한다.

| 대상 | 방법 |
|---|---|
| 코드, 설정, 작은 참조표 | Git에 그대로 |
| 큰 바이너리 파일(모형 가중치, 이미지) | Git LFS: 저장소에는 포인터만, 실제 파일은 별도 저장소 |
| 분석 자료 버전 관리 | DVC 같은 도구, 또는 공유 저장소에 날짜별로 두고 경로만 코드에 |

자료를 Git에 넣지 않는다면 **자료를 다시 만드는 코드와 자료의 위치**를 Git에 남긴다. 자료 저장소 구조는 [분석용 데이터 저장소 구조](/posts/data-naming-standards)에 정리했다.

### 9.3 Jupyter 노트북

`.ipynb`는 코드, 출력, 그림(base64)을 한 JSON에 담는다. 셀을 다시 실행하기만 해도 실행 번호와 출력이 바뀌어 `git diff`가 읽을 수 없을 만큼 길어진다. 커밋 전에 출력을 지우거나(`jupyter nbconvert --clear-output`, `nbstripout`), 노트북을 `.py` 파일과 짝지어 두는 jupytext를 쓰면 diff가 코드 변경만 남는다. R Markdown과 Quarto 문서(`.Rmd`, `.qmd`)는 처음부터 텍스트라 이런 문제가 없다.

## 정리

1. 파일은 **작업 폴더 → (`add`) → 스테이징 영역 → (`commit`) → 로컬 저장소 → (`push`) → 원격 저장소**로 간다. 커밋까지는 내 컴퓨터 안의 일이고, 푸시해야 남에게 보인다.
2. 상태는 `git status`(짧게 `-s`), 변경은 `git diff`(커밋될 것은 `--staged`), 이력은 `git log --oneline`으로 본다. 예전 파일은 `git show 커밋:경로`로 꺼낸다.
3. 자료, 비밀, 환경 폴더는 `.gitignore`로 빼고, 잠금 파일은 올린다. 이미 추적 중인 파일은 `git rm --cached`로 끊는다.
4. `fetch`는 받아 오기만, `pull`은 받아서 합치기까지 한다. 푸시가 거절되면 `pull --rebase` 후 다시 푸시한다.
5. 브랜치는 커밋을 가리키는 이름표다. 같은 줄을 다르게 고치면 병합 충돌이 나고, 파일을 원하는 모습으로 고친 뒤 `add`와 `commit`으로 끝낸다.
6. 되돌리기는 영역에 따라 `restore`(작업 폴더), `restore --staged`(스테이징), `amend`·`reset`(푸시 전 커밋), `revert`(푸시한 커밋). **푸시한 이력은 고치지 않는다.**

## 참고자료

- [Pro Git, 2판 (한국어)](https://git-scm.com/book/ko/v2)
- [Git Reference Manual](https://git-scm.com/docs)
- [git-restore](https://git-scm.com/docs/git-restore), [git-switch](https://git-scm.com/docs/git-switch)
- [GitHub Docs - Ignoring files](https://docs.github.com/en/get-started/getting-started-with-git/ignoring-files)
- [GitHub Docs - About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
- [GitHub Docs - Removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
