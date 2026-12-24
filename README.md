# jjyun98.github.io

통계학 전공 수업과 교재, 데이터 분석과 파이프라인 작업을 정리하는 개인 노트 블로그다. Astro 기반 정적 사이트로 GitHub Pages에 배포한다.

## 시리즈

- 데이터 마이닝 (ISLR, R)
- 시계열 분석 (조신섭·손영숙·성병찬, R)
- 수리통계학 (Hogg·McKean·Craig, R)
- 회귀분석 (김충락·강근석, R)
- 실험계획법 (R)
- 생명과학통계 (이재원·박미라·유한나, SAS)
- 선형대수학 (하길찬, R·Python)
- 미시경제학 (Pindyck·Rubinfeld 기반 강의 자료)
- 딥러닝 (PyTorch)
- 확률과정론 (Python)
- 데이터 시각화 (Python)
- 기계학습 활용 (Python)
- R for Data Science (R)
- pandas에서 polars로 (Python)
- 현업 비즈니스 지표 총정리 (SQL)
- 데이터 분석 환경 (R·Python·SQL)
- 프로젝트 기록 (화장품 성분 분석)

## 글 작성 규칙

- 글 위치: `src/content/posts/<시리즈 폴더>/<slug>/index.md`. 데이터 분석 환경은 `data-env/`, 프로젝트 기록은 `projects/`. URL은 마지막 폴더 이름(`/posts/<slug>`)이라 폴더를 옮겨도 바뀌지 않는다
- 글 끝은 `## 정리` → `## 참고자료` 순서. 참고자료에는 실제로 참고한 교재·강의·공식 문서만 적는다
- 본문에 "다음 글", "이전 글" 같은 앞뒤 글 안내를 넣지 않는다(시리즈 목록이 대신한다). 다른 글은 이름으로 링크한다
- 태그는 전체 20개 이하로 유지하고, 한두 글에만 붙는 태그는 만들지 않는다
- `published`는 시리즈 안에서 겹치지 않게 `seriesOrder` 순서로 둔다
- 문체는 이다체, 그림은 Excalidraw 손그림 스타일 SVG (`./figures/`)
- R 코드 결과 이미지는 `./images/`에 저장
- 로고 원본: `src/assets/logo/*.excalidraw`

## 비밀 키 검사

- 공개 저장소라 API 키를 본문이나 코드에 적지 않는다. 예제에는 `YOUR_API_KEY` 같은 자리표시자를 쓴다
- 커밋할 때 `.githooks/pre-commit`이, 배포 전에 GitHub Actions가 [gitleaks](https://github.com/gitleaks/gitleaks)로 검사한다. `npm install`을 하면 훅이 켜지며, gitleaks는 따로 설치해야 한다 (`winget install gitleaks`)

## 기술 스택

- [Astro](https://astro.build/)
- TypeScript
- Tailwind CSS
- Markdown / MDX
- KaTeX
- Mermaid
- Pagefind

## 실행 방법

```bash
npm install
npm run dev
```

빌드와 로컬 프리뷰는 다음 명령으로 확인한다.

```bash
npm run build
npm run preview
```

## 프로젝트 구조

```text
src/content/posts/   블로그 글
src/pages/           Astro 라우트
src/components/      UI 컴포넌트
src/layouts/         페이지 레이아웃
src/site.config.ts   사이트 메타데이터와 테마 설정
public/              정적 파일
```

## 글 frontmatter

```md
---
title: '시리즈명 - 글 제목'
published: 2026-01-01
draft: false
description: '글 설명'
series: '시리즈명'
seriesOrder: 1
tags: ['tag']
---
```

시리즈 안의 순서는 `seriesOrder`가 있으면 그 값 순으로, 없으면 `published` 날짜 순으로 정렬된다.

## Credits

이 블로그는 [MultiTerm Astro](https://github.com/stelcodes/multiterm-astro)를 기반으로 커스터마이징했다.
