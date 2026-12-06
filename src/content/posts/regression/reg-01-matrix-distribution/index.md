---
title: '회귀분석 - 행렬과 분포 이론'
published: 2026-11-15
draft: false
description: '회귀분석에 필요한 행렬 이론(계수, 대각합, 역행렬, 일반화역행렬, 멱등행렬, 양정치, 벡터 미분)과 다변량정규분포, 정규벡터의 이차형식 분포, 추정과 검정의 기초를 정리한다.'
series: '회귀분석'
seriesOrder: 1
tags: ['통계학', '회귀분석', '수학', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 부산대 회귀분석(I) 1~4주 범위를 정리했다. 회귀분석의 거의 모든 결과는 "정규벡터에 행렬을 곱하면 어떻게 되는가"와 "정규벡터의 이차형식은 어떤 분포를 따르는가" 두 질문의 답에서 나온다. 이 글은 뒤에서 쓸 도구를 한곳에 모은다. 증명이 이미 [선형대수](/posts/la-orthonormal)나 [수리통계 정규선형모형](/posts/ms-12-normal-linear-models)에 있는 것은 요점만 쓰고 링크한다.

```r title="환경 설정"
# 이 시리즈는 기본 R과 R에 함께 설치되는 패키지(MASS, survival, splines, KernSmooth)만 쓴다.
options(digits = 5)
```

## 1. 행렬 기초

### 1.1 계수와 역행렬

$n \times p$ 행렬 $\mathbf{X}$의 **계수** $\text{rank}(\mathbf{X})$는 일차독립인 열(또는 행)의 최대 개수다. 회귀에서 자주 쓰는 성질은 다음과 같다.

- $\text{rank}(\mathbf{X}) = \text{rank}(\mathbf{X}'\mathbf{X}) = \text{rank}(\mathbf{XX}')$.
- $\text{rank}(\mathbf{AB}) \le \min\{\text{rank}(\mathbf{A}), \text{rank}(\mathbf{B})\}$. 정칙행렬을 곱해도 계수는 변하지 않는다.
- $p \times p$ 행렬 $\mathbf{X}'\mathbf{X}$가 정칙 $\iff$ $\text{rank}(\mathbf{X}) = p$ (**완전계수**).

첫 성질의 증명: $\mathbf{X}'\mathbf{X}\mathbf{v} = \mathbf{0}$이면 $\mathbf{v}'\mathbf{X}'\mathbf{X}\mathbf{v} = \lVert\mathbf{Xv}\rVert^2 = 0$이므로 $\mathbf{Xv} = \mathbf{0}$이다. 반대 방향은 자명하므로 두 행렬의 영공간이 같고, 열의 수가 같으니 계수도 같다. 회귀에서 이것은 "설명변수 사이에 완전한 일차종속이 없으면 정규방정식의 해가 유일하다"는 뜻이다.

분할행렬의 역행렬은 부분 회귀계수와 영향력 측도에서 쓴다. $\mathbf{A}$가 정칙일 때

$$
\begin{pmatrix}\mathbf{A} & \mathbf{B}\\ \mathbf{C} & \mathbf{D}\end{pmatrix}^{-1}
= \begin{pmatrix}\mathbf{A}^{-1} + \mathbf{A}^{-1}\mathbf{B}\mathbf{E}^{-1}\mathbf{C}\mathbf{A}^{-1} & -\mathbf{A}^{-1}\mathbf{B}\mathbf{E}^{-1}\\ -\mathbf{E}^{-1}\mathbf{C}\mathbf{A}^{-1} & \mathbf{E}^{-1}\end{pmatrix},
\quad \mathbf{E} = \mathbf{D} - \mathbf{C}\mathbf{A}^{-1}\mathbf{B}
$$

이다($\mathbf{E}$는 슈어 보수). 곱해서 단위행렬이 나오는지 확인하면 된다.

**셔먼-모리슨-우드베리 공식.** $\mathbf{A}$가 정칙이고 $1 + \mathbf{v}'\mathbf{A}^{-1}\mathbf{u} \ne 0$이면

$$
(\mathbf{A} + \mathbf{u}\mathbf{v}')^{-1} = \mathbf{A}^{-1} - \frac{\mathbf{A}^{-1}\mathbf{u}\mathbf{v}'\mathbf{A}^{-1}}{1 + \mathbf{v}'\mathbf{A}^{-1}\mathbf{u}}
$$

오른쪽에 $\mathbf{A} + \mathbf{uv}'$을 곱하면 $\mathbf{I} + \mathbf{A}^{-1}\mathbf{uv}' - \mathbf{A}^{-1}\mathbf{u}(1 + \mathbf{v}'\mathbf{A}^{-1}\mathbf{u})\mathbf{v}'/(1 + \mathbf{v}'\mathbf{A}^{-1}\mathbf{u}) = \mathbf{I}$이다. [6편](/posts/reg-06-residuals-influence)에서 관측값 하나를 지웠을 때 $(\mathbf{X}'\mathbf{X})^{-1}$이 어떻게 바뀌는지 계산할 때 쓴다($\mathbf{X}'_{(i)}\mathbf{X}_{(i)} = \mathbf{X}'\mathbf{X} - \mathbf{x}_i\mathbf{x}_i'$).

### 1.2 대각합

$\text{tr}(\mathbf{A}) = \sum_i a_{ii}$. 성질은 $\text{tr}(\mathbf{A} + \mathbf{B}) = \text{tr}(\mathbf{A}) + \text{tr}(\mathbf{B})$, $\text{tr}(c\mathbf{A}) = c\,\text{tr}(\mathbf{A})$, 그리고 가장 중요한 **순환성** $\text{tr}(\mathbf{AB}) = \text{tr}(\mathbf{BA})$다. 순환성 덕분에 스칼라 $\mathbf{x}'\mathbf{Ax} = \text{tr}(\mathbf{Axx}')$로 쓸 수 있고, 이차형식의 기댓값을 한 줄로 구한다(3.1절).

### 1.3 일반화역행렬

$\mathbf{X}$가 완전계수가 아니면 $\mathbf{X}'\mathbf{X}$의 역행렬이 없다. 이때 $\mathbf{AGA} = \mathbf{A}$를 만족하는 $\mathbf{G}$를 $\mathbf{A}$의 **일반화역행렬** $\mathbf{A}^-$라 한다. 유일하지 않지만 다음이 성립한다.

- 연립방정식 $\mathbf{Ab} = \mathbf{c}$가 해를 가지면 $\mathbf{b} = \mathbf{A}^-\mathbf{c}$는 해다($\mathbf{c} = \mathbf{Ab}_0$이면 $\mathbf{AA}^-\mathbf{c} = \mathbf{AA}^-\mathbf{Ab}_0 = \mathbf{Ab}_0 = \mathbf{c}$).
- $\mathbf{X}(\mathbf{X}'\mathbf{X})^-\mathbf{X}'$는 일반화역행렬의 선택과 무관하며 $\mathbf{X}$의 열공간으로의 정사영행렬이다.

두 번째 성질 때문에 계수가 부족한 분산분석 모형에서도 적합값 $\hat{\mathbf{y}}$와 잔차제곱합은 유일하다. 회귀계수 자체는 유일하지 않지만, $\boldsymbol\lambda'\boldsymbol\beta$에서 $\boldsymbol\lambda'$이 $\mathbf{X}$의 행들의 일차결합이면(**추정가능함수**) $\boldsymbol\lambda'\hat{\boldsymbol\beta}$는 유일하다. **무어-펜로즈 역행렬** $\mathbf{A}^+$는 네 조건($\mathbf{AGA} = \mathbf{A}$, $\mathbf{GAG} = \mathbf{G}$, $\mathbf{AG}$와 $\mathbf{GA}$가 대칭)을 모두 만족하는 유일한 일반화역행렬이고, 특이값분해로 구한다([SVD 글](/posts/la-svd)).

### 1.4 멱등행렬과 정사영

$\mathbf{A}^2 = \mathbf{A}$인 행렬을 **멱등행렬**이라 한다. 대칭 멱등행렬은 다음 성질을 가진다.

1. 고유값은 0 또는 1이다($\mathbf{Av} = \lambda\mathbf{v}$이면 $\lambda\mathbf{v} = \mathbf{A}^2\mathbf{v} = \lambda^2\mathbf{v}$).
2. $\text{rank}(\mathbf{A}) = \text{tr}(\mathbf{A})$ (고유값 1의 개수).
3. $\mathbf{I} - \mathbf{A}$도 대칭 멱등이고 $\mathbf{A}(\mathbf{I} - \mathbf{A}) = \mathbf{0}$.
4. $\mathbf{A}$는 그 열공간으로의 정사영이다.

회귀에서 등장하는 대칭 멱등행렬은 세 가지다.

| 행렬 | 정의 | 계수 | 역할 |
|---|---|---|---|
| $\mathbf{H}$ | $\mathbf{X}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'$ | $p$ | 적합값 $\hat{\mathbf y} = \mathbf{Hy}$ (모자행렬) |
| $\mathbf{I} - \mathbf{H}$ | | $n - p$ | 잔차 $\mathbf{e} = (\mathbf{I} - \mathbf{H})\mathbf{y}$ |
| $\mathbf{J}/n$ | $\mathbf{1}\mathbf{1}'/n$ | 1 | 평균 $\bar y\mathbf{1}$ |

$p$는 절편을 포함한 회귀계수의 수다. $\text{tr}(\mathbf{H}) = \text{tr}((\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{X}) = \text{tr}(\mathbf{I}_p) = p$로 순환성을 쓰면 계수가 바로 나온다.

### 1.5 양정치행렬

대칭행렬 $\mathbf{A}$가 모든 $\mathbf{v} \ne \mathbf{0}$에 대해 $\mathbf{v}'\mathbf{Av} > 0$이면 **양정치**, $\ge 0$이면 **양반정치**라 한다. 고유값이 모두 양수(음이 아님)인 것과 같다. 공분산행렬은 양반정치다($\mathbf{v}'\text{Cov}(\mathbf{Y})\mathbf{v} = \text{Var}(\mathbf{v}'\mathbf{Y}) \ge 0$). 두 추정량의 공분산행렬을 비교할 때 "$\mathbf{A} - \mathbf{B}$가 양반정치"를 $\mathbf{A} \ge \mathbf{B}$로 쓰며, 이것은 모든 일차결합 $\mathbf{v}'\hat{\boldsymbol\beta}$의 분산이 작다는 뜻이다. 가우스-마르코프 정리가 이 의미로 "최소분산"을 말한다.

양정치행렬은 $\mathbf{A} = \mathbf{A}^{1/2}\mathbf{A}^{1/2}$인 대칭 제곱근($\boldsymbol\Gamma\boldsymbol\Lambda^{1/2}\boldsymbol\Gamma'$)과 콜레스키 분해 $\mathbf{A} = \mathbf{LL}'$을 가진다. 가중최소제곱([9편](/posts/reg-09-boxcox-wls))에서 오차를 백색화할 때 쓴다.

### 1.6 벡터 미분

스칼라 함수 $f(\mathbf{b})$를 벡터 $\mathbf{b}$로 미분한 것은 각 성분의 편미분을 모은 열벡터다. 회귀에 필요한 공식은 세 개다.

$$
\frac{\partial\,\mathbf{a}'\mathbf{b}}{\partial\mathbf{b}} = \mathbf{a}, \qquad
\frac{\partial\,\mathbf{b}'\mathbf{A}\mathbf{b}}{\partial\mathbf{b}} = (\mathbf{A} + \mathbf{A}')\mathbf{b} = 2\mathbf{A}\mathbf{b}\ (\mathbf{A}\text{ 대칭}), \qquad
\frac{\partial^2\,\mathbf{b}'\mathbf{A}\mathbf{b}}{\partial\mathbf{b}\,\partial\mathbf{b}'} = 2\mathbf{A}
$$

이것으로 잔차제곱합 $S(\mathbf{b}) = (\mathbf{y} - \mathbf{Xb})'(\mathbf{y} - \mathbf{Xb}) = \mathbf{y}'\mathbf{y} - 2\mathbf{b}'\mathbf{X}'\mathbf{y} + \mathbf{b}'\mathbf{X}'\mathbf{X}\mathbf{b}$를 미분하면 $-2\mathbf{X}'\mathbf{y} + 2\mathbf{X}'\mathbf{Xb} = \mathbf{0}$, 곧 **정규방정식** $\mathbf{X}'\mathbf{Xb} = \mathbf{X}'\mathbf{y}$를 얻는다. 이계도함수 $2\mathbf{X}'\mathbf{X}$가 양반정치이므로 해는 최솟값이다.

```r title="모자행렬의 성질 확인 (cars 자료)"
X <- cbind(1, cars$speed)
H <- X %*% solve(t(X) %*% X) %*% t(X)
c(대칭 = isSymmetric(H), 멱등 = all.equal(H %*% H, H), 대각합 = sum(diag(H)))
```

```text
  대칭   멱등 대각합 
     1      1      2 
```

## 2. 다변량정규분포

### 2.1 평균벡터와 공분산행렬

확률벡터 $\mathbf{Y} = (Y_1, \dots, Y_n)'$의 평균은 $E(\mathbf{Y}) = (EY_1, \dots, EY_n)'$, 공분산행렬은 $\text{Cov}(\mathbf{Y}) = E[(\mathbf{Y} - \boldsymbol\mu)(\mathbf{Y} - \boldsymbol\mu)']$이다. 상수 행렬 $\mathbf{A}$, 벡터 $\mathbf{b}$에 대해

$$
E(\mathbf{AY} + \mathbf{b}) = \mathbf{A}\boldsymbol\mu + \mathbf{b}, \qquad \text{Cov}(\mathbf{AY} + \mathbf{b}) = \mathbf{A}\,\text{Cov}(\mathbf{Y})\,\mathbf{A}', \qquad \text{Cov}(\mathbf{AY}, \mathbf{BY}) = \mathbf{A}\,\text{Cov}(\mathbf{Y})\,\mathbf{B}'
$$

이다. 회귀의 추정량 $\hat{\boldsymbol\beta} = (\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{y}$와 잔차 $\mathbf{e} = (\mathbf{I} - \mathbf{H})\mathbf{y}$는 모두 $\mathbf{y}$의 일차변환이므로, 평균과 공분산은 이 공식 하나로 구한다. 예를 들어 $\text{Cov}(\mathbf{y}) = \sigma^2\mathbf{I}$이면 $\text{Cov}(\hat{\boldsymbol\beta}, \mathbf{e}) = \sigma^2(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'(\mathbf{I} - \mathbf{H}) = \mathbf{0}$이다($\mathbf{X}'\mathbf{H} = \mathbf{X}'$).

### 2.2 정의와 성질

$\mathbf{Y} \sim N_n(\boldsymbol\mu, \boldsymbol\Sigma)$의 밀도는 ($\boldsymbol\Sigma$ 양정치)

$$
f(\mathbf{y}) = (2\pi)^{-n/2}|\boldsymbol\Sigma|^{-1/2}\exp\left\{-\tfrac12(\mathbf{y} - \boldsymbol\mu)'\boldsymbol\Sigma^{-1}(\mathbf{y} - \boldsymbol\mu)\right\}
$$

이고 mgf는 $M(\mathbf{t}) = \exp(\mathbf{t}'\boldsymbol\mu + \tfrac12\mathbf{t}'\boldsymbol\Sigma\mathbf{t})$다. 회귀에서 쓰는 성질은 다음 네 가지다([수리통계 다변량정규](/posts/ms-04-special-distributions)에 증명).

1. **일차변환:** $\mathbf{AY} + \mathbf{b} \sim N(\mathbf{A}\boldsymbol\mu + \mathbf{b}, \mathbf{A}\boldsymbol\Sigma\mathbf{A}')$. mgf에 $\mathbf{A}'\mathbf{t}$를 넣으면 바로 나온다.
2. **주변분포:** 부분벡터도 정규다(1에서 $\mathbf{A}$를 선택행렬로).
3. **무상관 = 독립:** 결합정규인 $\mathbf{AY}$와 $\mathbf{BY}$는 $\mathbf{A}\boldsymbol\Sigma\mathbf{B}' = \mathbf{0}$이면 독립이다. 결합 mgf가 두 mgf의 곱으로 나뉘기 때문이다. 정규가 아니면 성립하지 않는다.
4. **조건부분포:** $\mathbf{Y} = (\mathbf{Y}_1', \mathbf{Y}_2')'$이면 $\mathbf{Y}_1 \mid \mathbf{Y}_2 = \mathbf{y}_2 \sim N(\boldsymbol\mu_1 + \boldsymbol\Sigma_{12}\boldsymbol\Sigma_{22}^{-1}(\mathbf{y}_2 - \boldsymbol\mu_2),\ \boldsymbol\Sigma_{11} - \boldsymbol\Sigma_{12}\boldsymbol\Sigma_{22}^{-1}\boldsymbol\Sigma_{21})$.

4번은 회귀의 출발점이다. $(Y, X)$가 이변량정규이면 $E(Y \mid X = x) = \mu_Y + \rho\frac{\sigma_Y}{\sigma_X}(x - \mu_X)$로 **조건부 평균이 $x$의 일차식**이고, 조건부 분산 $\sigma_Y^2(1 - \rho^2)$은 $x$와 무관하다. 단순선형회귀의 두 가정(선형성, 등분산)이 이변량정규에서 저절로 나온다.

3번 때문에 정규 오차 회귀에서 $\hat{\boldsymbol\beta}$와 잔차 $\mathbf{e}$가 독립이고(2.1절에서 공분산이 0), 따라서 $\hat{\boldsymbol\beta}$와 $s^2 = \mathbf{e}'\mathbf{e}/(n - p)$도 독립이다. $t$통계량의 분자와 분모가 독립인 이유가 이것이다.

## 3. 이차형식의 분포

### 3.1 기댓값

$E(\mathbf{Y}) = \boldsymbol\mu$, $\text{Cov}(\mathbf{Y}) = \boldsymbol\Sigma$이면 (정규성 없이)

$$
E(\mathbf{Y}'\mathbf{AY}) = \text{tr}(\mathbf{A}\boldsymbol\Sigma) + \boldsymbol\mu'\mathbf{A}\boldsymbol\mu
$$

이다. $\mathbf{Y}'\mathbf{AY} = \text{tr}(\mathbf{AYY}')$이고 $E(\mathbf{YY}') = \boldsymbol\Sigma + \boldsymbol\mu\boldsymbol\mu'$이기 때문이다. 회귀에서 $\mathbf{A} = \mathbf{I} - \mathbf{H}$, $\boldsymbol\mu = \mathbf{X}\boldsymbol\beta$, $\boldsymbol\Sigma = \sigma^2\mathbf{I}$를 넣으면 $(\mathbf{I} - \mathbf{H})\mathbf{X}\boldsymbol\beta = \mathbf{0}$이므로

$$
E(\text{SSE}) = \sigma^2\,\text{tr}(\mathbf{I} - \mathbf{H}) = (n - p)\sigma^2
$$

이고, $s^2 = \text{SSE}/(n - p)$가 $\sigma^2$의 불편추정량이다. 이 결과는 오차의 정규성이 필요 없다.

### 3.2 카이제곱분포가 되는 조건

$\mathbf{Y} \sim N_n(\boldsymbol\mu, \sigma^2\mathbf{I})$이고 $\mathbf{A}$가 계수 $r$인 대칭행렬일 때

$$
\frac{\mathbf{Y}'\mathbf{AY}}{\sigma^2} \sim \chi^2(r, \lambda),\ \ \lambda = \frac{\boldsymbol\mu'\mathbf{A}\boldsymbol\mu}{\sigma^2} \iff \mathbf{A}\text{가 멱등}
$$

이다. $\chi^2(r, \lambda)$는 비중심모수 $\lambda$인 **비중심 카이제곱분포**다($\lambda$의 정의에 $1/2$을 붙이는 교재도 있으니 주의한다). 증명은 $\mathbf{A} = \boldsymbol\Gamma'\boldsymbol\Lambda\boldsymbol\Gamma$로 대각화한 뒤 $\mathbf{W} = \boldsymbol\Gamma\mathbf{Y}/\sigma$가 독립 정규임을 쓰면 된다. 자세한 단계는 [수리통계 정규선형모형 1절](/posts/ms-12-normal-linear-models)에 있다.

### 3.3 독립 조건

$\mathbf{Y} \sim N_n(\boldsymbol\mu, \sigma^2\mathbf{I})$일 때

- 이차형식 $\mathbf{Y}'\mathbf{AY}$와 $\mathbf{Y}'\mathbf{BY}$는 $\mathbf{AB} = \mathbf{0}$이면 독립이다.
- 일차형식 $\mathbf{LY}$와 이차형식 $\mathbf{Y}'\mathbf{AY}$는 $\mathbf{LA} = \mathbf{0}$이면 독립이다.

$\mathbf{A}$, $\mathbf{B}$가 대칭 멱등인 경우만 보이면 회귀에는 충분하다. $\mathbf{Y}'\mathbf{AY} = \lVert\mathbf{AY}\rVert^2$이고 $\text{Cov}(\mathbf{AY}, \mathbf{BY}) = \sigma^2\mathbf{AB} = \mathbf{0}$이므로 2.2절의 성질 3에 의해 $\mathbf{AY}$와 $\mathbf{BY}$가 독립이고, 그 함수인 두 이차형식도 독립이다.

**코크란 정리.** $\mathbf{I} = \mathbf{A}_1 + \cdots + \mathbf{A}_k$이고 각 $\mathbf{A}_i$가 계수 $r_i$인 대칭행렬일 때, $\sum r_i = n$이면 각 $\mathbf{Y}'\mathbf{A}_i\mathbf{Y}/\sigma^2$은 서로 독립인 (비중심) 카이제곱이다. 회귀의 분산분석표 $\mathbf{I} = \mathbf{J}/n + (\mathbf{H} - \mathbf{J}/n) + (\mathbf{I} - \mathbf{H})$가 이 형태이며, 계수는 $1 + (p - 1) + (n - p) = n$이다. [5편](/posts/reg-05-quadratic-forms)에서 자세히 다룬다.

```r title="SSE/σ²가 χ²(n-p)를 따르는지 모의실험으로 확인"
set.seed(1)
n <- nrow(cars); p <- 2; sigma <- 15
sse <- replicate(5000, {
  y <- X %*% c(-17, 4) + rnorm(n, 0, sigma)
  sum(((diag(n) - H) %*% y)^2)
})
c(평균 = mean(sse / sigma^2), 이론평균 = n - p,
  분산 = var(sse / sigma^2), 이론분산 = 2 * (n - p))
```

```text
    평균 이론평균     분산 이론분산 
  48.133   48.000   96.470   96.000 
```

2~3절의 도구가 회귀의 검정으로 이어지는 길을 한 장으로 모으면 다음과 같다. $\mathbf{b}$는 $\mathbf{y}$의 일차변환이라 정규를 따르고, SSE는 멱등행렬 $\mathbf{I} - \mathbf{H}$의 이차형식이라 카이제곱을 따르며, $(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'(\mathbf{I} - \mathbf{H}) = \mathbf{0}$이라 둘이 독립이다. 이 세 가지가 갖춰져야 $t$와 $F$ 통계량을 만들 수 있다.

![정규 오차 모형에서 b는 일차변환으로 정규분포를, SSE는 멱등 이차형식으로 카이제곱분포를 따르고, 두 통계량이 독립이라서 t검정과 F검정이 만들어진다](./figures/fig-reg-dist-flow.svg)

## 4. 추정과 검정의 기초

### 4.1 점추정량의 성질

추정량 $\hat\theta$의 평균제곱오차는 분산과 편향 제곱으로 나뉜다.

$$
\text{MSE}(\hat\theta) = E(\hat\theta - \theta)^2 = \text{Var}(\hat\theta) + [E(\hat\theta) - \theta]^2
$$

회귀분석(I)은 **불편** 추정량 가운데 분산이 가장 작은 것을 찾는다(가우스-마르코프). 회귀분석(II)의 능형회귀와 슈타인 추정량은 약간의 편향을 허용해 분산을 크게 줄이면 MSE가 더 작아질 수 있다는 데서 출발한다([11편](/posts/reg-11-ridge-lasso-stein)). 두 학기를 잇는 축이 이 분해다.

벡터 추정량은 $\text{MSE}(\hat{\boldsymbol\theta}) = E\lVert\hat{\boldsymbol\theta} - \boldsymbol\theta\rVert^2 = \text{tr}\,\text{Cov}(\hat{\boldsymbol\theta}) + \lVert E\hat{\boldsymbol\theta} - \boldsymbol\theta\rVert^2$이다.

### 4.2 최소제곱과 최대가능도

모형 $\mathbf{y} = \mathbf{X}\boldsymbol\beta + \boldsymbol\varepsilon$, $\boldsymbol\varepsilon \sim N(\mathbf{0}, \sigma^2\mathbf{I})$의 로그가능도는

$$
\ell(\boldsymbol\beta, \sigma^2) = -\frac n2\log(2\pi\sigma^2) - \frac{1}{2\sigma^2}(\mathbf{y} - \mathbf{X}\boldsymbol\beta)'(\mathbf{y} - \mathbf{X}\boldsymbol\beta)
$$

이다. $\boldsymbol\beta$에 대한 최대화는 잔차제곱합의 최소화와 같으므로 **정규 오차에서 MLE = 최소제곱 추정량**이다. $\sigma^2$로 미분하면 $\hat\sigma^2_{\text{MLE}} = \text{SSE}/n$이고, 이것은 편향되어 있다($E = (n - p)\sigma^2/n$). 회귀에서는 불편인 $s^2 = \text{SSE}/(n - p)$를 쓴다.

### 4.3 가설검정과 신뢰구간

검정의 기본 도구는 세 분포다.

| 분포 | 만드는 법 | 회귀에서의 쓰임 |
|---|---|---|
| $t(\nu)$ | $Z/\sqrt{V/\nu}$, $Z \sim N(0,1)$과 $V \sim \chi^2(\nu)$ 독립 | 개별 계수 검정, 평균반응·예측구간 |
| $F(\nu_1, \nu_2)$ | $(V_1/\nu_1)/(V_2/\nu_2)$, 독립 카이제곱 | 회귀의 유의성, 부분 F검정, 일반선형가설 |
| $F(\nu_1, \nu_2, \lambda)$ | 분자가 비중심 카이제곱 | 검정력 계산 |

$t(\nu)^2 = F(1, \nu)$이므로 계수 하나에 대한 $t$검정과 부분 F검정은 같은 결론을 준다.

유의수준 $\alpha$의 검정과 $100(1 - \alpha)\%$ 신뢰구간은 쌍대다. $H_0: \beta_j = b$를 기각하지 않는 $b$의 집합이 $\beta_j$의 신뢰구간이다. 여러 계수를 함께 볼 때는 개별 구간 대신 신뢰영역(타원)이나 본페로니 구간을 쓴다([4편](/posts/reg-04-multiple-regression)).

가능도비 검정은 회귀의 F검정을 일반화한다. 정규 선형모형에서 축소모형 대 완전모형의 가능도비 $\Lambda = (\text{SSE}_F/\text{SSE}_R)^{n/2}$는 F통계량의 단조함수이므로, 두 검정은 같다. GLM([12편](/posts/reg-12-glm-logistic))에서는 F검정 대신 가능도비(편차) 검정을 쓴다.

## 비교

| 개념 | 정규성이 필요한가 | 회귀에서의 결과 |
|---|---|---|
| $E(\mathbf{AY}) = \mathbf{A}\boldsymbol\mu$, $\text{Cov}(\mathbf{AY}) = \mathbf{A\Sigma A}'$ | 아니오 | $\hat{\boldsymbol\beta}$의 불편성과 공분산 |
| $E(\mathbf{Y}'\mathbf{AY}) = \text{tr}(\mathbf{A\Sigma}) + \boldsymbol\mu'\mathbf{A}\boldsymbol\mu$ | 아니오 | $s^2$의 불편성 |
| 무상관 ⇒ 독립 | 예 | $\hat{\boldsymbol\beta}$와 $s^2$의 독립 |
| 멱등 ⇒ 카이제곱 | 예 | $\text{SSE}/\sigma^2 \sim \chi^2(n - p)$, $t$·$F$ 검정 |
| 최소제곱 = MLE | 예 | 가능도비 검정 = F검정 |

정규성은 **추정**이 아니라 **분포**(검정과 구간)에 필요하다. 표본이 크면 중심극한정리로 $\hat{\boldsymbol\beta}$가 근사적으로 정규가 되어 검정이 대체로 유지된다.

## 정리

- $\text{rank}(\mathbf{X}'\mathbf{X}) = \text{rank}(\mathbf{X})$이므로 완전계수이면 정규방정식의 해가 유일하다. 그렇지 않아도 $\hat{\mathbf y}$와 추정가능함수는 유일하다.
- $\mathbf{H}$, $\mathbf{I} - \mathbf{H}$, $\mathbf{J}/n$은 대칭 멱등(정사영)이고 계수 = 대각합이다.
- 정규벡터의 일차변환은 정규, 결합정규에서 무상관은 독립, 대칭 멱등 이차형식은 카이제곱이다.
- $E(\text{SSE}) = (n - p)\sigma^2$는 정규성 없이 성립한다. $t$, $F$ 분포는 정규성이 필요하다.
- MSE = 분산 + 편향²는 회귀분석(I)의 불편 추정과 (II)의 축소 추정을 잇는다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1 강의계획서.
- Searle, S. R., *Matrix Algebra Useful for Statistics*, Wiley.
- Kutner, M. H., Nachtsheim, C. J., Neter, J., Li, W., *Applied Linear Statistical Models*, 5th ed., McGraw-Hill.
