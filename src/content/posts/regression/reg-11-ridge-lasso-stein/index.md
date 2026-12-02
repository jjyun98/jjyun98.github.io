---
title: '회귀분석 - 능형회귀, 라쏘, 슈타인 축소추정'
published: 2026-11-29
draft: false
description: '편향을 허용해 분산을 줄이는 축소추정을 정리한다. 능형 추정량의 유도와 정준형, 평균제곱오차가 최소제곱보다 작아지는 k가 존재한다는 호얼-케너드 정리의 증명, k의 선택(능형 트레이스, HKB, GCV), 라쏘의 직교설계 해(연점 임계)와 좌표하강법, 제임스-스타인 추정량과 슈타인 보조정리를 이용한 위험 계산을 다룬다.'
series: '회귀분석'
seriesOrder: 11
tags: ['통계학', '회귀분석', '기계학습', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 5~7주 범위다. [4편](/posts/reg-04-multiple-regression)의 가우스-마르코프 정리는 최소제곱이 **불편** 추정량 중 최선이라고 말한다. 그러나 [1편](/posts/reg-01-matrix-distribution)의 분해 MSE = 분산 + 편향²에서 보면, 약간의 편향을 허용해 분산을 크게 줄이면 MSE가 더 작아질 수 있다. 이 글의 세 방법은 모두 추정량을 0 쪽으로 **축소**해 이 이득을 얻는다. 능형회귀는 [7편](/posts/reg-07-multicollinearity)의 공선성 문제에 대한 답이고, 라쏘는 축소와 변수선택을 함께 하며, 슈타인 추정량은 "축소가 언제나 이득"이라는 놀라운 결과를 준다. 교차검증으로 조율 모수를 고르는 실습은 [데이터 마이닝 정규화 글](/posts/dm-regularization)에 있고, 여기서는 이론을 중심으로 본다. 예시는 7편의 `longley` 자료다.

```r title="환경 설정"
options(digits = 4)
library(MASS)
d <- longley
Z <- scale(as.matrix(d[, 1:6]))          # 표준화 설명변수
yc <- d$Employed - mean(d$Employed)      # 중심화 반응 (절편은 따로)
n <- nrow(Z); p <- ncol(Z)
```

설명변수를 표준화하고 반응을 중심화해 절편을 분리한다. 축소는 척도에 의존하므로 표준화가 필요하고, 절편은 축소하지 않는다.

## 1. 능형회귀

### 1.1 정의

$$
\hat{\boldsymbol\beta}_k = (\mathbf{X}'\mathbf{X} + k\mathbf{I})^{-1}\mathbf{X}'\mathbf{y}, \qquad k \ge 0
$$

호얼과 케너드(1970)는 공선성으로 $\mathbf{X}'\mathbf{X}$가 특이에 가까울 때 대각원소에 $k$를 더해 안정화하자고 제안했다. 같은 추정량을 세 가지로 볼 수 있다.

- **벌점 최소제곱:** $\lVert\mathbf{y} - \mathbf{X}\boldsymbol\beta\rVert^2 + k\lVert\boldsymbol\beta\rVert^2$의 최소화. 미분하면 $-2\mathbf{X}'(\mathbf{y} - \mathbf{X}\boldsymbol\beta) + 2k\boldsymbol\beta = \mathbf{0}$이다.
- **제약 최소제곱:** $\lVert\boldsymbol\beta\rVert^2 \le t$ 아래에서 SSE 최소화. 라그랑주 승수가 $k$다.
- **베이즈 사후평균:** $\boldsymbol\beta \sim N(\mathbf{0}, \tau^2\mathbf{I})$ 사전분포와 정규 오차에서 사후평균이 $\hat{\boldsymbol\beta}_k$이고 $k = \sigma^2/\tau^2$이다.

### 1.2 평균과 공분산

$\mathbf{Z}_k = (\mathbf{X}'\mathbf{X} + k\mathbf{I})^{-1}\mathbf{X}'\mathbf{X}$로 두면 $\hat{\boldsymbol\beta}_k = \mathbf{Z}_k\mathbf{b}$($\mathbf{b}$는 OLS)이므로

$$
E(\hat{\boldsymbol\beta}_k) = \mathbf{Z}_k\boldsymbol\beta \ne \boldsymbol\beta, \qquad \text{Cov}(\hat{\boldsymbol\beta}_k) = \sigma^2\mathbf{Z}_k(\mathbf{X}'\mathbf{X})^{-1}\mathbf{Z}_k'
$$

이다. 편향이 생기는 대신 공분산은 작아진다.

### 1.3 정준형

$\mathbf{X}'\mathbf{X} = \mathbf{P}\boldsymbol\Lambda\mathbf{P}'$($\lambda_1 \ge \cdots \ge \lambda_p > 0$)로 고유분해하고 $\boldsymbol\alpha = \mathbf{P}'\boldsymbol\beta$, $\mathbf{W} = \mathbf{XP}$로 회전하면 $\mathbf{W}'\mathbf{W} = \boldsymbol\Lambda$가 대각이다. 이 좌표에서 OLS는 $\hat\alpha_j = \mathbf{w}_j'\mathbf{y}/\lambda_j$, 능형은

$$
\hat\alpha_{k,j} = \frac{\lambda_j}{\lambda_j + k}\hat\alpha_j
$$

이다. 능형회귀는 각 주성분 방향의 OLS 계수를 $\lambda_j/(\lambda_j + k)$배로 줄인다. 고유값이 큰(정보가 많은) 방향은 거의 그대로 두고, 고유값이 작은(공선성) 방향은 크게 줄인다. [7편](/posts/reg-07-multicollinearity)의 주성분회귀가 작은 성분을 0 또는 1로 자르는 것이라면, 능형은 부드럽게 줄이는 것이다.

### 1.4 평균제곱오차와 호얼-케너드 정리

회전은 거리를 보존하므로 $\text{MSE}(\hat{\boldsymbol\beta}_k) = E\lVert\hat{\boldsymbol\alpha}_k - \boldsymbol\alpha\rVert^2$이다. $\text{Var}(\hat\alpha_j) = \sigma^2/\lambda_j$이므로

$$
\text{MSE}(k) = \underbrace{\sigma^2\sum_j\frac{\lambda_j}{(\lambda_j + k)^2}}_{\gamma_1(k):\ \text{분산}} + \underbrace{k^2\sum_j\frac{\alpha_j^2}{(\lambda_j + k)^2}}_{\gamma_2(k):\ \text{편향}^2}
$$

이다. $k = 0$이면 $\sigma^2\sum1/\lambda_j$로 OLS의 MSE다. 작은 $\lambda_j$가 하나만 있어도 이 값은 매우 크다.

**정리 (호얼-케너드).** $\text{MSE}(k) < \text{MSE}(0)$인 $k > 0$이 항상 존재한다.

*증명.* 미분하면

$$
\gamma_1'(k) = -2\sigma^2\sum_j\frac{\lambda_j}{(\lambda_j + k)^3}, \qquad \gamma_2'(k) = 2k\sum_j\frac{\lambda_j\alpha_j^2}{(\lambda_j + k)^3}
$$

이다. $k = 0$에서 $\gamma_1'(0) = -2\sigma^2\sum1/\lambda_j^2 < 0$, $\gamma_2'(0) = 0$이므로 $\text{MSE}'(0) < 0$이다. MSE는 $k$에 대해 연속이므로 0 근방의 어떤 $k > 0$에서 $\text{MSE}(k) < \text{MSE}(0)$이다. 더 구체적으로, $\text{MSE}'(k) < 0$이 되는 충분조건은 모든 $j$에서 $k\alpha_j^2 < \sigma^2$, 곧 $0 < k < \sigma^2/\alpha_{\max}^2$이다. $\square$

분산은 $k$에 대해 단조감소, 편향²은 단조증가하므로 그 사이에 최적 $k$가 있다. 문제는 최적 $k$가 미지의 $\boldsymbol\alpha$, $\sigma^2$에 의존한다는 것이다.

### 1.5 $k$의 선택

- **능형 트레이스:** $k$에 따른 계수 경로를 그려, 계수가 안정되는 가장 작은 $k$를 고른다. 주관적이다.
- **HKB 추정:** $\hat k = p\hat\sigma^2/\mathbf{b}'\mathbf{b}$. 모든 $\alpha_j^2$가 같을 때의 최적값 $k = \sigma^2/\alpha^2$에서 나왔다.
- **일반화 교차검증(GCV):** 능형 적합값은 $\hat{\mathbf y} = \mathbf{H}_k\mathbf{y}$, $\mathbf{H}_k = \mathbf{X}(\mathbf{X}'\mathbf{X} + k\mathbf{I})^{-1}\mathbf{X}'$이다. 유효자유도 $\text{df}(k) = \text{tr}(\mathbf{H}_k) = \sum\lambda_j/(\lambda_j + k)$를 써서

$$
\text{GCV}(k) = \frac{\lVert\mathbf{y} - \hat{\mathbf y}_k\rVert^2/n}{[1 - \text{df}(k)/n]^2}
$$

를 최소화한다. [6편](/posts/reg-06-residuals-influence)의 PRESS에서 $h_{ii}$를 평균 $\text{df}/n$으로 바꾼 것이다.

```r title="정준형으로 계산한 능형 추정량과 직접 계산 비교"
ev <- eigen(crossprod(Z)); lam <- ev$values; P <- ev$vectors
alpha_ols <- drop(t(P) %*% crossprod(Z, yc)) / lam
ridge <- function(k) drop(P %*% (lam / (lam + k) * alpha_ols))
k0 <- 0.05
cbind(정준형 = setNames(ridge(k0), colnames(Z)), 직접 = drop(solve(crossprod(Z) + k0 * diag(p), crossprod(Z, yc))))
round(c(고유값 = lam), 4)
```

```text
              정준형    직접
GNP.deflator  0.4409  0.4409
GNP           1.0368  1.0368
Unemployed   -1.1617 -1.1617
Armed.Forces -0.5011 -0.5011
Population   -0.3557 -0.3557
Year          3.2704  3.2704
고유값1 고유값2 고유값3 고유값4 고유값5 고유값6 
69.0507 17.6301  3.0514  0.2239  0.0383  0.0057
```

```r title="HKB와 GCV로 고른 k"
b_ols <- ridge(0); s2 <- sum((yc - Z %*% b_ols)^2) / (n - p - 1)
k_hkb <- p * s2 / sum(b_ols^2)
ks <- 10^seq(-4, 1, length.out = 200)
gcv <- sapply(ks, function(k) { df <- sum(lam / (lam + k)); mean((yc - Z %*% ridge(k))^2) / (1 - df / n)^2 })
k_gcv <- ks[which.min(gcv)]
c(k_HKB = k_hkb, k_GCV = k_gcv, df_GCV = sum(lam / (lam + k_gcv)))
tab <- cbind(OLS = b_ols, HKB = ridge(k_hkb), GCV = ridge(k_gcv)); rownames(tab) <- colnames(Z)
round(tab, 3)
```

```text
   k_HKB    k_GCV   df_GCV 
0.006012 0.002553 5.613994 
                OLS    HKB    GCV
GNP.deflator  0.163 -0.048 -0.004
GNP          -3.560 -0.747 -1.844
Unemployed   -1.888 -1.492 -1.650
Armed.Forces -0.719 -0.632 -0.670
Population   -0.355 -1.010 -0.817
Year          8.709  6.464  7.443
```

```r base title="능형 트레이스"
ks2 <- 10^seq(-4, 0.5, length.out = 200)
B <- t(sapply(ks2, ridge))
matplot(log10(ks2), B, type = "l", lty = 1, lwd = 2, col = 1:6,
        xlab = expression(log[10](k)), ylab = "표준화 계수")
abline(v = log10(c(k_hkb, k_gcv)), lty = c(2, 3)); abline(h = 0, col = "grey")
legend("topright", colnames(Z), col = 1:6, lwd = 2, bty = "n", cex = 0.8)
```
![능형 트레이스](./images/ridge-trace.png)

점선은 GCV($k = 0.0026$), 파선은 HKB($k = 0.0060$)다. OLS에서 연도(8.7)와 GNP(−3.6)는 큰 값이 서로 반대 부호로 상쇄하는 전형적인 공선성 모양이다. $k$를 키우면 두 계수가 빠르게 0 쪽으로 다가가고, GNP는 $k \approx 0.01$에서 부호가 양으로 바뀐다. $k \approx 0.1$을 넘으면 시간과 함께 커지는 네 변수(GNP 디플레이터, GNP, 인구, 연도)의 계수가 거의 같은 값으로 모인다. 능형은 상관된 변수들에 효과를 고르게 나누어 준다. HKB와 GCV가 고른 $k$는 매우 작아서, 계수가 아직 OLS 쪽에 있는 영역이다. 표본이 16개뿐이고 고유값 $\lambda_6 = 0.0057$이 극단적으로 작아, $k$가 조금만 커져도 그 방향이 크게 줄어든다(0.0057/(0.0057 + 0.0026) ≈ 0.69배).

## 2. 라쏘

### 2.1 정의

$$
\hat{\boldsymbol\beta}^{L} = \arg\min_{\boldsymbol\beta}\frac12\lVert\mathbf{y} - \mathbf{X}\boldsymbol\beta\rVert^2 + \lambda\sum_j|\beta_j|
$$

벌점이 $\ell_1$ 노름이다(티브시라니, 1996). 제약형 $\sum|\beta_j| \le t$의 영역은 꼭짓점이 축 위에 있는 다면체(2차원에서는 마름모)여서, SSE의 등고선 타원이 꼭짓점에서 처음 닿기 쉽다. 그러면 일부 계수가 **정확히 0**이 된다. 능형의 원형 제약에서는 그런 일이 (확률 1로) 일어나지 않는다. 라쏘는 축소와 변수선택을 한 번에 한다.

### 2.2 직교설계에서의 해

$\mathbf{X}'\mathbf{X} = \mathbf{I}$이면 목적함수가 좌표별로 분리되어 $\frac12(\beta_j - b_j)^2 + \lambda|\beta_j|$를 각각 최소화한다($b_j$는 OLS). $\beta_j > 0$이면 미분해서 $\beta_j = b_j - \lambda$(이것이 양수일 때), $\beta_j < 0$이면 $b_j + \lambda$, 그 외에는 0에서 최소다(0에서의 부분미분 $[-\lambda, \lambda]$가 $b_j$를 포함). 따라서

$$
\hat\beta_j^L = \text{sign}(b_j)(|b_j| - \lambda)_+ \quad (\text{연점 임계, soft thresholding})
$$

이다. 같은 설계에서 능형은 $b_j/(1 + k)$(비례 축소), 최선 부분집합 선택은 $b_jI(|b_j| > \lambda')$(경점 임계)이다. 라쏘는 작은 계수를 0으로 만들고 큰 계수는 일정량 $\lambda$만큼 줄이므로, 큰 계수에도 편향이 남는다.

### 2.3 좌표하강법

일반 설계에서는 닫힌 해가 없다. 표준화된 $\mathbf{X}$($\mathbf{x}_j'\mathbf{x}_j = n$)에서 다른 계수를 고정하고 $\beta_j$ 하나만 최적화하면 직교설계의 경우와 같은 연점 임계가 된다.

$$
\beta_j \leftarrow \frac{S\left(\frac1n\mathbf{x}_j'\mathbf{r}_{(j)},\ \lambda\right)}{1}, \qquad \mathbf{r}_{(j)} = \mathbf{y} - \sum_{l \ne j}\mathbf{x}_l\beta_l, \quad S(z, \lambda) = \text{sign}(z)(|z| - \lambda)_+
$$

(여기서는 목적함수를 $\frac{1}{2n}\lVert\cdot\rVert^2 + \lambda\lVert\boldsymbol\beta\rVert_1$로 둔다.) 이것을 $j = 1, \dots, p$에 대해 수렴할 때까지 반복한다. 목적함수가 볼록이고 벌점이 좌표별로 분리되므로 전역해로 수렴한다. `glmnet`이 이 방법을 쓴다.

```r title="좌표하강법으로 라쏘 경로 계산"
Zs <- Z * sqrt(n / (n - 1))                 # x_j'x_j = n이 되게 다시 척도 조정
soft <- function(z, l) sign(z) * pmax(abs(z) - l, 0)
lasso_cd <- function(l, b = rep(0, p)) {
  for (it in 1:5000) {
    b_old <- b
    for (j in 1:p) {
      r <- yc - Zs[, -j] %*% b[-j]
      b[j] <- soft(sum(Zs[, j] * r) / n, l)
    }
    if (max(abs(b - b_old)) < 1e-10) break
  }
  b
}
lmax <- max(abs(crossprod(Zs, yc))) / n     # 이보다 크면 모든 계수가 0
ls <- lmax * 10^seq(0, -4, length.out = 80)
Bl <- t(sapply(ls, lasso_cd)); colnames(Bl) <- colnames(Z)
round(Bl[c(10, 30, 50, 80), ], 3)
c(lambda_max = lmax)
```

```text
     GNP.deflator    GNP Unemployed Armed.Forces Population  Year
[1,]        0.000  2.173      0.000        0.000      0.000 0.000
[2,]        0.000  3.354     -0.204        0.000      0.000 0.000
[3,]        0.000  0.000     -1.240       -0.452      0.000 4.309
[4,]        0.014 -2.532     -1.704       -0.669     -0.615 7.839
lambda_max 
     3.345
```

```r base title="라쏘 경로"
matplot(log10(ls), Bl, type = "l", lty = 1, lwd = 2, col = 1:6,
        xlab = expression(log[10](lambda)), ylab = "표준화 계수")
abline(h = 0, col = "grey")
legend("topright", colnames(Z), col = 1:6, lwd = 2, bty = "n", cex = 0.8)
```
![라쏘 경로](./images/lasso-path.png)

$\lambda$를 줄여 가면 변수가 하나씩 들어온다. 처음에는 GNP 하나만 들어오고(첫 행), 실업자 수가 뒤따른다. 그런데 $\lambda$를 더 줄이면 연도가 들어오면서 GNP가 다시 0으로 빠진다(셋째 행). 연도와 GNP가 거의 같은 정보를 담고 있어 둘 중 하나만 있으면 되기 때문이다. 마지막 행($\lambda$가 가장 작음)은 OLS에 가까워져 GNP가 음수로 돌아온다. 라쏘는 상관된 변수 묶음에서 하나만 고르는 경향이 있고, 어느 것을 고를지는 자료에 민감하다. 상관된 변수를 함께 고르고 싶으면 능형 벌점을 섞은 **일래스틱넷** $\lambda[\alpha\lVert\boldsymbol\beta\rVert_1 + (1 - \alpha)\lVert\boldsymbol\beta\rVert^2/2]$을 쓴다.

## 3. 슈타인 축소추정

### 3.1 놀라운 사실

$\mathbf{X} \sim N_p(\boldsymbol\theta, \sigma^2\mathbf{I})$에서 관측값 하나로 $\boldsymbol\theta$를 추정한다. $\hat{\boldsymbol\theta} = \mathbf{X}$는 MLE이고 불편이며 최소분산 불편이고, 위험(MSE)은 $p\sigma^2$이다. 그런데 슈타인(1956)은 $p \ge 3$이면 이 추정량이 **허용되지 않음**(모든 $\boldsymbol\theta$에서 위험이 더 작거나 같고, 어떤 $\boldsymbol\theta$에서는 더 작은 추정량이 존재함)을 보였다. 제임스와 슈타인(1961)이 그 추정량을 구체적으로 제시했다.

$$
\hat{\boldsymbol\theta}^{JS} = \left(1 - \frac{(p - 2)\sigma^2}{\lVert\mathbf{X}\rVert^2}\right)\mathbf{X}
$$

$\mathbf{X}$를 원점 쪽으로 줄인다. 줄이는 정도는 $\lVert\mathbf{X}\rVert$가 작을수록(원점 근처일수록) 크다. 놀라운 점은 성분들이 서로 무관한 양(예: 서로 다른 야구 선수의 타율, 서로 다른 지역의 비율)이어도 함께 축소하면 **전체** 위험이 줄어든다는 것이다.

### 3.2 슈타인 보조정리

**보조정리.** $Z \sim N(\theta, \sigma^2)$이고 $g$가 미분 가능하며 $E|g'(Z)| < \infty$이면 $E[(Z - \theta)g(Z)] = \sigma^2E[g'(Z)]$.

*증명.* $\phi$를 $N(\theta, \sigma^2)$ 밀도라 하면 $\phi'(z) = -\frac{z - \theta}{\sigma^2}\phi(z)$이다. 부분적분으로

$$
E[(Z - \theta)g(Z)] = \int g(z)(z - \theta)\phi(z)\,dz = -\sigma^2\int g(z)\phi'(z)\,dz = \sigma^2\int g'(z)\phi(z)\,dz
$$

이다(경계항은 $g\phi \to 0$). $\square$

다변량에서는 $\mathbf{g}: \mathbb{R}^p \to \mathbb{R}^p$에 대해 $E[(\mathbf{X} - \boldsymbol\theta)'\mathbf{g}(\mathbf{X})] = \sigma^2E[\sum_i\partial g_i/\partial X_i]$이다.

### 3.3 위험 계산

$\hat{\boldsymbol\theta} = \mathbf{X} - \mathbf{g}(\mathbf{X})$ 꼴의 추정량의 위험은

$$
E\lVert\mathbf{X} - \mathbf{g} - \boldsymbol\theta\rVert^2 = p\sigma^2 - 2E[(\mathbf{X} - \boldsymbol\theta)'\mathbf{g}] + E\lVert\mathbf{g}\rVert^2 = p\sigma^2 - 2\sigma^2E[\nabla\cdot\mathbf{g}] + E\lVert\mathbf{g}\rVert^2
$$

이다. 제임스-스타인은 $\mathbf{g}(\mathbf{x}) = c\,\mathbf{x}/\lVert\mathbf{x}\rVert^2$, $c = (p - 2)\sigma^2$이다. 발산을 계산하면 $\partial(x_i/\lVert\mathbf{x}\rVert^2)/\partial x_i = 1/\lVert\mathbf{x}\rVert^2 - 2x_i^2/\lVert\mathbf{x}\rVert^4$이므로 $\nabla\cdot\mathbf{g} = c(p - 2)/\lVert\mathbf{x}\rVert^2$이다. 또 $\lVert\mathbf{g}\rVert^2 = c^2/\lVert\mathbf{x}\rVert^2$이다. 대입하면

$$
R(\boldsymbol\theta, \hat{\boldsymbol\theta}^{JS}) = p\sigma^2 - (p - 2)^2\sigma^4\,E\left[\frac{1}{\lVert\mathbf{X}\rVert^2}\right] < p\sigma^2
$$

이다($p \ge 3$이면 $E[1/\lVert\mathbf{X}\rVert^2] < \infty$이고 양수). 모든 $\boldsymbol\theta$에서 MLE보다 위험이 작다. $\boldsymbol\theta = \mathbf{0}$이면 $\lVert\mathbf{X}\rVert^2/\sigma^2 \sim \chi^2(p)$, $E[1/\chi^2(p)] = 1/(p - 2)$이므로 위험이 $2\sigma^2$까지 줄어든다. $\lVert\boldsymbol\theta\rVert \to \infty$이면 이득이 0으로 사라진다. $c$를 일반 상수로 두고 위험을 최소화하면 $c = (p - 2)\sigma^2$이 최적이고, $p \le 2$이면 이득이 없다.

**양의 부분.** $\lVert\mathbf{X}\rVert^2 < (p - 2)\sigma^2$이면 축소 계수가 음수가 되어 부호가 뒤집힌다. 계수를 $(1 - \cdot)_+$로 0에서 자른 **양의 부분 제임스-스타인 추정량**은 위험이 더 작다(그래서 원래 JS도 허용되지 않는다).

### 3.4 회귀에서의 슈타인 추정

$\mathbf{b} \sim N_p(\boldsymbol\beta, \sigma^2(\mathbf{X}'\mathbf{X})^{-1})$에서 $\mathbf{X}'\mathbf{X}$의 계량으로 축소하면

$$
\hat{\boldsymbol\beta}^{S} = \left(1 - \frac{(p - 2)\hat\sigma^2}{\mathbf{b}'\mathbf{X}'\mathbf{X}\mathbf{b}}\cdot\frac{n - p}{n - p + 2}\right)\mathbf{b}
$$

이다($\sigma^2$을 $s^2$으로 추정한 데 따른 보정 $\frac{n - p}{n - p + 2}$가 붙는다). 이 추정량은 손실 $(\hat{\boldsymbol\beta} - \boldsymbol\beta)'\mathbf{X}'\mathbf{X}(\hat{\boldsymbol\beta} - \boldsymbol\beta)$(예측 오차)에서 OLS를 지배한다. 모든 방향을 **같은 비율**로 줄이므로, 방향마다 다르게 줄이는 능형과 다르다. 공선성 문제를 직접 다루지는 않는다.

```r title="제임스-스타인 위험을 모의실험으로 확인 (p = 10, σ = 1)"
set.seed(2026)
risk <- function(theta, B = 20000) {
  X <- matrix(rnorm(B * length(theta), theta), B, byrow = TRUE)
  nx <- rowSums(X^2); pp <- length(theta)
  js <- X * (1 - (pp - 2) / nx); jsp <- X * pmax(0, 1 - (pp - 2) / nx)
  th <- matrix(theta, B, pp, byrow = TRUE)
  c(MLE = mean(rowSums((X - th)^2)), JS = mean(rowSums((js - th)^2)), JS양의부분 = mean(rowSums((jsp - th)^2)))
}
sapply(c(0, 1, 3, 10), function(r) risk(rep(r / sqrt(10), 10)))   # 열: ||θ|| = 0, 1, 3, 10
```

```text
             [,1]  [,2]  [,3]  [,4]
MLE        10.026 9.978 9.966 9.986
JS          2.014 2.728 5.985 9.378
JS양의부분  1.272 2.067 5.849 9.378
```

$\lVert\boldsymbol\theta\rVert = 0$에서 JS의 위험은 이론값 $2$에 가깝고, $\lVert\boldsymbol\theta\rVert$가 커질수록 MLE의 위험 $p = 10$에 다가간다. 모든 경우에 MLE보다 작고, 양의 부분 추정량이 조금 더 작다.

## 비교

| | OLS | 능형 | 라쏘 | 제임스-스타인 |
|---|---|---|---|---|
| 벌점·형태 | 없음 | $k\lVert\boldsymbol\beta\rVert_2^2$ | $\lambda\lVert\boldsymbol\beta\rVert_1$ | 데이터 의존 공통 축소 |
| 직교설계의 해 | $b_j$ | $b_j/(1 + k)$ | $\text{sign}(b_j)(\lvert b_j\rvert - \lambda)_+$ | $(1 - c/\lVert\mathbf{b}\rVert^2)b_j$ |
| 정준 방향별 축소 | 없음 | $\lambda_j/(\lambda_j + k)$, 방향마다 다름 | 닫힌 식 없음 | 모든 방향 같음 |
| 계수가 정확히 0 | 아니오 | 아니오 | 예 | 아니오 |
| 공선성 | 약함 | 강함 | 상관 묶음에서 하나 선택 | 다루지 않음 |
| 이론적 보장 | BLUE | MSE를 줄이는 $k$ 존재 | 희소 모형에서 예측·선택 일치성 | $p \ge 3$이면 OLS를 지배 |
| 베이즈 해석 | 평평한 사전 | 정규 사전 | 라플라스 사전(사후최빈값) | 경험적 베이즈 |

## 요약

- 능형 $(\mathbf{X}'\mathbf{X} + k\mathbf{I})^{-1}\mathbf{X}'\mathbf{y}$는 주성분 방향의 OLS 계수를 $\lambda_j/(\lambda_j + k)$배로 줄이며, MSE가 OLS보다 작은 $k > 0$이 항상 존재한다(호얼-케너드).
- $k$는 능형 트레이스, HKB, GCV로 고른다. 유효자유도는 $\sum\lambda_j/(\lambda_j + k)$다.
- 라쏘의 직교설계 해는 연점 임계이고, 일반 설계에서는 좌표하강법으로 푼다. 계수가 정확히 0이 되어 변수선택을 겸한다.
- 제임스-스타인 추정량은 $p \ge 3$이면 모든 $\boldsymbol\theta$에서 MLE보다 위험이 작다. 증명의 핵심은 슈타인 보조정리 $E[(Z - \theta)g(Z)] = \sigma^2E[g'(Z)]$다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Hoerl, A. E., Kennard, R. W. (1970). Ridge regression: Biased estimation for nonorthogonal problems. *Technometrics*, 12, 55–67.
- Tibshirani, R. (1996). Regression shrinkage and selection via the lasso. *JRSS B*, 58, 267–288.
- James, W., Stein, C. (1961). Estimation with quadratic loss. *Proc. 4th Berkeley Symposium*, 1, 361–379.
- Efron, B., Morris, C. (1977). Stein's paradox in statistics. *Scientific American*, 236(5), 119–127.
