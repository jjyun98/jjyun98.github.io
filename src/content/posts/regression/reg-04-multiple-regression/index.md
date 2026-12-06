---
title: '회귀분석 - 중선형회귀모형'
published: 2026-11-18
draft: false
description: '중회귀모형의 행렬 표현, 정규방정식과 최소제곱 추정량, 추정량의 평균과 공분산, 다변량 가우스-마르코프 정리의 증명, 편회귀계수의 의미(프리시-워-로벨 정리와 추가변수그림), 개별 계수 추론과 동시 신뢰영역, 전체 F검정, 수정결정계수, 추가제곱합과 부분 F검정, 표준화 회귀계수를 정리한다.'
series: '회귀분석'
seriesOrder: 4
tags: ['통계학', '회귀분석', '수학', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 9~10주 범위다. [2편](/posts/reg-02-simple-regression)의 결과를 행렬로 다시 쓰면 설명변수가 몇 개든 같은 식이 된다. 새로 생기는 문제는 "다른 변수를 고정했을 때"라는 편회귀계수의 의미와, 여러 계수를 함께 검정하는 방법이다. 예시는 R의 `stackloss` 자료다(질산 공장 21일의 암모니아 손실 `stack.loss`, 공기 흐름 `Air.Flow`, 냉각수 온도 `Water.Temp`, 산 농도 `Acid.Conc.`).

```r title="환경 설정"
options(digits = 5)
d <- stackloss
X <- cbind(1, as.matrix(d[, 1:3])); y <- d$stack.loss
n <- nrow(X); p <- ncol(X)
```

## 1. 모형

$$
y_i = \beta_0 + \beta_1x_{i1} + \cdots + \beta_kx_{ik} + \varepsilon_i \quad\Longleftrightarrow\quad \mathbf{y} = \mathbf{X}\boldsymbol\beta + \boldsymbol\varepsilon
$$

$\mathbf{y}$는 $n \times 1$, $\mathbf{X}$는 첫 열이 1인 $n \times p$ 설계행렬($p = k + 1$), $\boldsymbol\beta$는 $p \times 1$이다. 가정은 $E(\boldsymbol\varepsilon) = \mathbf{0}$, $\text{Cov}(\boldsymbol\varepsilon) = \sigma^2\mathbf{I}$, 추론에는 $\boldsymbol\varepsilon \sim N_n(\mathbf{0}, \sigma^2\mathbf{I})$, 그리고 $\text{rank}(\mathbf{X}) = p$다.

"선형"은 **모수에 대해** 선형이라는 뜻이다. $y = \beta_0 + \beta_1x + \beta_2x^2 + \varepsilon$이나 $y = \beta_0 + \beta_1\log x + \varepsilon$도 선형모형이다. $y = \beta_0e^{\beta_1x} + \varepsilon$은 비선형모형이다([14편](/posts/reg-14-nonlinear-nonparametric)).

## 2. 최소제곱 추정

### 2.1 추정량

[1편](/posts/reg-01-matrix-distribution) 1.6절의 벡터 미분으로 정규방정식 $\mathbf{X}'\mathbf{X}\mathbf{b} = \mathbf{X}'\mathbf{y}$를 얻고, $\mathbf{X}$가 완전계수이면

$$
\mathbf{b} = \hat{\boldsymbol\beta} = (\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{y}, \qquad \hat{\mathbf{y}} = \mathbf{X}\mathbf{b} = \mathbf{Hy}, \qquad \mathbf{e} = (\mathbf{I} - \mathbf{H})\mathbf{y}
$$

이다. 기하학적으로 $\hat{\mathbf{y}}$는 $\mathbf{y}$를 $\mathbf{X}$의 열공간에 정사영한 벡터이고, 정규방정식 $\mathbf{X}'(\mathbf{y} - \mathbf{Xb}) = \mathbf{0}$은 "잔차가 모든 설명변수 열과 직교한다"는 뜻이다([사영 글](/posts/la-orthonormal)). 수치 계산은 $(\mathbf{X}'\mathbf{X})^{-1}$을 직접 구하지 않고 QR 분해로 한다. `lm()`도 QR을 쓴다.

![y를 X의 열공간 평면에 수직으로 내린 발이 적합값 ŷ이고, 그 수직선이 잔차 e다. 평면 위의 다른 점 Xβ까지의 거리는 항상 e보다 길다](./figures/fig-reg-projection.svg)

평면 위의 점 $\mathbf{X}\boldsymbol\beta$ 가운데 $\mathbf{y}$와의 거리 $\lVert\mathbf{y} - \mathbf{X}\boldsymbol\beta\rVert$가 가장 짧은 점은 수선의 발이다. 잔차제곱합을 최소화하는 것과 수선의 발을 찾는 것은 같은 문제다. 잔차가 평면과 직각이라는 조건이 정규방정식이다.

```r title="정규방정식 풀이와 lm 비교"
b <- solve(crossprod(X), crossprod(X, y))
fit <- lm(stack.loss ~ ., data = d)
cbind(정규방정식 = drop(b), lm = coef(fit))
```

```text
           정규방정식        lm
            -39.91967 -39.91967
Air.Flow      0.71564   0.71564
Water.Temp    1.29529   1.29529
Acid.Conc.   -0.15212  -0.15212
```

### 2.2 평균과 공분산

$\mathbf{b} = \mathbf{A}\mathbf{y}$, $\mathbf{A} = (\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'$로 일차변환이므로

$$
E(\mathbf{b}) = \mathbf{AX}\boldsymbol\beta = \boldsymbol\beta, \qquad \text{Cov}(\mathbf{b}) = \sigma^2\mathbf{AA}' = \sigma^2(\mathbf{X}'\mathbf{X})^{-1}
$$

이다. $j$번째 계수의 분산은 $\sigma^2c_{jj}$, $c_{jj}$는 $(\mathbf{X}'\mathbf{X})^{-1}$의 $j$번째 대각원소다. 오차분산은 $s^2 = \text{SSE}/(n - p)$로 불편추정하고([1편](/posts/reg-01-matrix-distribution) 3.1절), 정규 오차에서는

$$
\mathbf{b} \sim N_p(\boldsymbol\beta, \sigma^2(\mathbf{X}'\mathbf{X})^{-1}), \qquad \frac{(n - p)s^2}{\sigma^2} \sim \chi^2(n - p), \qquad \mathbf{b} \perp s^2
$$

이다. 독립인 이유는 $\text{Cov}(\mathbf{b}, \mathbf{e}) = \sigma^2\mathbf{A}(\mathbf{I} - \mathbf{H}) = \mathbf{0}$이고 결합정규이기 때문이다.

### 2.3 가우스-마르코프 정리

**정리.** $E(\boldsymbol\varepsilon) = \mathbf{0}$, $\text{Cov}(\boldsymbol\varepsilon) = \sigma^2\mathbf{I}$이면, 임의의 상수벡터 $\mathbf{c}$에 대해 $\mathbf{c}'\mathbf{b}$는 $\mathbf{c}'\boldsymbol\beta$의 선형 불편 추정량 가운데 분산이 가장 작다. 행렬로는 임의의 선형 불편 추정량 $\tilde{\boldsymbol\beta}$에 대해 $\text{Cov}(\tilde{\boldsymbol\beta}) - \text{Cov}(\mathbf{b})$가 양반정치다.

*증명.* $\tilde{\boldsymbol\beta} = \mathbf{My}$가 모든 $\boldsymbol\beta$에서 불편이려면 $\mathbf{MX}\boldsymbol\beta = \boldsymbol\beta$, 곧 $\mathbf{MX} = \mathbf{I}$이어야 한다. $\mathbf{D} = \mathbf{M} - \mathbf{A}$로 두면 $\mathbf{DX} = \mathbf{MX} - \mathbf{AX} = \mathbf{0}$이므로 $\mathbf{DA}' = \mathbf{DX}(\mathbf{X}'\mathbf{X})^{-1} = \mathbf{0}$이다. 따라서

$$
\text{Cov}(\tilde{\boldsymbol\beta}) = \sigma^2(\mathbf{A} + \mathbf{D})(\mathbf{A} + \mathbf{D})' = \sigma^2\mathbf{AA}' + \sigma^2\mathbf{DD}' = \text{Cov}(\mathbf{b}) + \sigma^2\mathbf{DD}'
$$

이고 $\mathbf{DD}'$은 양반정치다. 등호는 $\mathbf{D} = \mathbf{0}$일 때만 성립한다. $\square$

결론은 모든 일차결합 $\mathbf{c}'\boldsymbol\beta$에 대해 성립한다. 따라서 평균반응 $\mathbf{x}_0'\boldsymbol\beta$의 추정량 $\mathbf{x}_0'\mathbf{b}$도 BLUE다.

## 3. 편회귀계수의 의미

$b_j$는 "다른 설명변수를 고정했을 때 $x_j$가 한 단위 커질 때 평균반응의 변화"다. 이것을 정확히 말해 주는 것이 다음 정리다.

**프리시-워-로벨(FWL) 정리.** $\mathbf{X} = [\mathbf{X}_1\ \mathbf{x}_j]$로 나누고, $\mathbf{H}_1$을 $\mathbf{X}_1$의 모자행렬이라 하자. $\mathbf{y}$와 $\mathbf{x}_j$를 각각 $\mathbf{X}_1$에 회귀한 잔차를 $\mathbf{e}_{y|1} = (\mathbf{I} - \mathbf{H}_1)\mathbf{y}$, $\mathbf{e}_{j|1} = (\mathbf{I} - \mathbf{H}_1)\mathbf{x}_j$라 하면

$$
b_j = \frac{\mathbf{e}_{j|1}'\mathbf{e}_{y|1}}{\mathbf{e}_{j|1}'\mathbf{e}_{j|1}}
$$

이고, $\mathbf{e}_{y|1}$을 $\mathbf{e}_{j|1}$에 회귀한 잔차는 전체 모형의 잔차와 같다.

*증명.* 전체 적합을 $\mathbf{y} = \mathbf{X}_1\mathbf{b}_1 + \mathbf{x}_jb_j + \mathbf{e}$로 쓰고 양변에 $\mathbf{I} - \mathbf{H}_1$을 곱한다. $(\mathbf{I} - \mathbf{H}_1)\mathbf{X}_1 = \mathbf{0}$이고, $\mathbf{e}$는 $\mathbf{X}_1$의 열과 직교하므로 $(\mathbf{I} - \mathbf{H}_1)\mathbf{e} = \mathbf{e}$다. 따라서 $\mathbf{e}_{y|1} = \mathbf{e}_{j|1}b_j + \mathbf{e}$이다. 여기서 $\mathbf{e}$는 $\mathbf{x}_j$와 $\mathbf{X}_1$ 모두와 직교하므로 $\mathbf{e}_{j|1}$과도 직교한다. 그러므로 이 식은 $\mathbf{e}_{y|1}$을 $\mathbf{e}_{j|1}$에 (절편 없이) 회귀한 최소제곱 분해이고, 기울기가 $b_j$, 잔차가 $\mathbf{e}$다. $\square$

즉 $b_j$는 **$x_j$에서 다른 변수로 설명되는 부분을 걷어 낸 나머지**로 **$y$에서 다른 변수로 설명되는 부분을 걷어 낸 나머지**를 설명하는 기울기다. 이 두 잔차의 산점도를 **추가변수그림**(편회귀그림)이라 하고, 기울기가 정확히 $b_j$다. $x_j$가 다른 변수와 강하게 상관되어 있으면 $\mathbf{e}_{j|1}$의 변동이 작아져 $b_j$가 불안정해진다. 이것이 다중공선성이다([7편](/posts/reg-07-multicollinearity)).

이 정리에서 $\text{Var}(b_j) = \sigma^2/\mathbf{e}_{j|1}'\mathbf{e}_{j|1} = \sigma^2/[S_{jj}(1 - R_j^2)]$도 나온다. $R_j^2$은 $x_j$를 나머지 설명변수에 회귀한 결정계수, $S_{jj} = \sum(x_{ij} - \bar x_j)^2$이다.

```r title="FWL 정리 확인: Water.Temp의 편회귀계수"
ey <- resid(lm(stack.loss ~ Air.Flow + Acid.Conc., data = d))
ej <- resid(lm(Water.Temp ~ Air.Flow + Acid.Conc., data = d))
c(FWL = sum(ej * ey) / sum(ej^2), 전체모형 = coef(fit)[["Water.Temp"]],
  단순회귀 = coef(lm(stack.loss ~ Water.Temp, data = d))[[2]])
```

```text
     FWL 전체모형 단순회귀 
  1.2953   1.2953   2.8174
```

냉각수 온도만으로 회귀한 기울기는 공기 흐름과의 상관을 함께 담고 있어 편회귀계수보다 크다. 단순회귀 기울기와 편회귀계수는 설명변수끼리 직교할 때만 같다.

```r base w=7 h=4.3 title="Water.Temp의 추가변수그림"
plot(ej, ey, pch = 16, col = "grey40",
     xlab = "Water.Temp | 나머지 변수의 잔차", ylab = "stack.loss | 나머지 변수의 잔차")
abline(lm(ey ~ ej), lwd = 2, col = "firebrick")
```
![추가변수그림](./images/added-variable.png)

## 4. 추론

### 4.1 개별 계수

$$
t_j = \frac{b_j - \beta_j}{s\sqrt{c_{jj}}} \sim t(n - p)
$$

로 $H_0: \beta_j = 0$을 검정하고 신뢰구간 $b_j \pm t_{\alpha/2}(n - p)s\sqrt{c_{jj}}$를 만든다. 이 검정은 "**다른 변수가 모형에 있을 때** $x_j$를 추가로 넣을 가치가 있는가"를 묻는다. 그래서 변수들이 서로 상관되어 있으면 개별 $t$검정은 모두 유의하지 않은데 전체 F검정은 유의한 일이 생긴다.

### 4.2 동시 신뢰영역

$\boldsymbol\beta$ 전체의 $100(1 - \alpha)\%$ 신뢰영역은

$$
\{\boldsymbol\beta : (\mathbf{b} - \boldsymbol\beta)'\mathbf{X}'\mathbf{X}(\mathbf{b} - \boldsymbol\beta) \le p\,s^2F_\alpha(p, n - p)\}
$$

인 타원체다. 분자 $(\mathbf{b} - \boldsymbol\beta)'\mathbf{X}'\mathbf{X}(\mathbf{b} - \boldsymbol\beta)/\sigma^2 \sim \chi^2(p)$이고 $s^2$과 독립이기 때문이다. 두 계수의 신뢰타원은 축이 기울어 있는데, 기울기는 두 추정량의 상관을 반영한다. 개별 구간을 직사각형으로 겹쳐 놓으면 타원과 다른 영역이 되어 "각각은 그럴듯하지만 함께는 그럴듯하지 않은" 값이 생긴다. $g$개 계수를 동시에 볼 때 간단한 방법은 본페로니 구간 $b_j \pm t_{\alpha/(2g)}(n - p)\text{se}(b_j)$이다.

### 4.3 평균반응과 예측

$\mathbf{x}_0 = (1, x_{01}, \dots, x_{0k})'$에서

$$
\text{Var}(\mathbf{x}_0'\mathbf{b}) = \sigma^2\mathbf{x}_0'(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_0, \qquad \text{Var}(y_0 - \mathbf{x}_0'\mathbf{b}) = \sigma^2[1 + \mathbf{x}_0'(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_0]
$$

이다. $\mathbf{x}_0'(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_0$은 $\mathbf{x}_0$이 자료의 중심에서 (마할라노비스 거리로) 얼마나 먼지를 잰다. 각 변수가 범위 안에 있어도 **조합이** 자료 구름 밖이면 외삽이 되어 이 값이 커진다.

```r title="계수표, 신뢰구간, 평균반응 구간"
summary(fit)$coefficients
confint(fit)
x0 <- data.frame(Air.Flow = 60, Water.Temp = 20, Acid.Conc. = 85)
rbind(신뢰 = predict(fit, x0, interval = "confidence"), 예측 = predict(fit, x0, interval = "prediction"))
```

```text
             Estimate Std. Error  t value   Pr(>|t|)
(Intercept) -39.91967   11.89600 -3.35572 0.00375031
Air.Flow      0.71564    0.13486  5.30661 0.00005799
Water.Temp    1.29529    0.36802  3.51957 0.00263005
Acid.Conc.   -0.15212    0.15629 -0.97331 0.34404610
                2.5 %    97.5 %
(Intercept) -65.01803 -14.82131
Air.Flow      0.43111   1.00017
Water.Temp    0.51882   2.07175
Acid.Conc.   -0.48187   0.17763
     fit     lwr    upr
1 15.994 14.2735 17.715
1 15.994  8.9382 23.050
```

산 농도는 공기 흐름과 냉각수 온도가 있을 때 추가 설명력이 없다.

## 5. 분산분석과 결정계수

### 5.1 전체 F검정

$\text{SST} = \text{SSR} + \text{SSE}$는 단순회귀와 같다. 행렬로는 $\text{SST} = \mathbf{y}'(\mathbf{I} - \mathbf{J}/n)\mathbf{y}$, $\text{SSR} = \mathbf{y}'(\mathbf{H} - \mathbf{J}/n)\mathbf{y}$, $\text{SSE} = \mathbf{y}'(\mathbf{I} - \mathbf{H})\mathbf{y}$이며 자유도는 $n - 1 = (p - 1) + (n - p)$이다.

$$
F = \frac{\text{SSR}/(p - 1)}{\text{SSE}/(n - p)} \sim F(p - 1, n - p) \quad (H_0: \beta_1 = \cdots = \beta_k = 0)
$$

이 검정은 "설명변수 중 적어도 하나는 쓸모가 있는가"를 묻는다. 분포의 근거는 [5편](/posts/reg-05-quadratic-forms)에서 보인다.

### 5.2 결정계수와 수정결정계수

$R^2 = \text{SSR}/\text{SST}$는 변수를 추가하면 **줄어들지 않는다**. 열공간이 커지면 사영이 더 가까워질 뿐 멀어질 수 없기 때문이다. 그래서 변수 수가 다른 모형을 비교할 때는 자유도로 보정한 **수정결정계수**를 쓴다.

$$
R_a^2 = 1 - \frac{\text{SSE}/(n - p)}{\text{SST}/(n - 1)} = 1 - (1 - R^2)\frac{n - 1}{n - p}
$$

$R_a^2$는 $s^2$이 작아질 때만 커진다. 변수를 하나 추가할 때 $R_a^2$이 커지는 것은 그 변수의 $|t| > 1$인 것과 같다. 유의수준 5%의 기준($|t| > 2$ 근처)보다 느슨하므로, $R_a^2$ 최대화는 변수를 다소 많이 고르는 경향이 있다.

## 6. 추가제곱합과 부분 F검정

변수 묶음 $\mathbf{X}_2$($q$개)를 모형에 추가할 가치가 있는지 묻는다($H_0: \boldsymbol\beta_2 = \mathbf{0}$).

$$
\text{SSR}(\mathbf{X}_2 \mid \mathbf{X}_1) = \text{SSE}(\mathbf{X}_1) - \text{SSE}(\mathbf{X}_1, \mathbf{X}_2), \qquad
F = \frac{\text{SSR}(\mathbf{X}_2 \mid \mathbf{X}_1)/q}{\text{MSE}(\mathbf{X}_1, \mathbf{X}_2)} \sim F(q, n - p)
$$

**추가제곱합**은 $\mathbf{X}_1$이 이미 있을 때 $\mathbf{X}_2$가 더 줄여 주는 잔차제곱합이다. 변수를 넣는 순서에 따라 두 종류가 있다.

- **순차 제곱합(Type I).** $x_1$, $x_2 \mid x_1$, $x_3 \mid x_1, x_2$처럼 차례로 추가한다. 합이 SSR이 된다. R의 `anova(fit)`가 이것이며 순서에 따라 값이 달라진다.
- **부분 제곱합(Type II·III).** 각 변수를 **나머지 전부**가 있을 때 마지막으로 추가한다. 합이 SSR이 아니다. 각 변수의 부분 F는 그 변수 $t$의 제곱과 같다.

설명변수들이 서로 직교하면 두 제곱합이 같고 순서가 무관하다. 실험계획에서 직교 설계를 선호하는 이유다.

```r title="순차 제곱합은 순서에 따라 다르다"
anova(fit)
anova(lm(stack.loss ~ Acid.Conc. + Water.Temp + Air.Flow, data = d))
# 부분 F: 산 농도와 냉각수 온도를 함께 뺄 수 있는가 (q = 2)
anova(lm(stack.loss ~ Air.Flow, data = d), fit)
```

```text
Analysis of Variance Table

Response: stack.loss
           Df Sum Sq Mean Sq F value  Pr(>F)    
Air.Flow    1   1750    1750  166.37 3.3e-10 ***
Water.Temp  1    130     130   12.39  0.0026 ** 
Acid.Conc.  1     10      10    0.95  0.3440    
Residuals  17    179      11                    
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
Analysis of Variance Table

Response: stack.loss
           Df Sum Sq Mean Sq F value  Pr(>F)    
Acid.Conc.  1    331     331    31.4 3.1e-05 ***
Water.Temp  1   1263    1263   120.1 4.0e-09 ***
Air.Flow    1    296     296    28.2 5.8e-05 ***
Residuals  17    179      11                    
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
Analysis of Variance Table

Model 1: stack.loss ~ Air.Flow
Model 2: stack.loss ~ Air.Flow + Water.Temp + Acid.Conc.
  Res.Df RSS Df Sum of Sq    F Pr(>F)   
1     19 319                            
2     17 179  2       140 6.67 0.0073 **
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
```

산 농도를 먼저 넣으면 제곱합 331을 가져가지만, 마지막에 넣으면 10뿐이다. 공기 흐름도 처음에는 1750, 마지막에는 296이다. 세 번째 표는 공기 흐름만 있는 모형에 두 변수를 함께 더하는 부분 F검정이다. $F(2, 17) = 6.67$, $p = 0.0073$으로, 두 변수 중 적어도 하나는 필요하다(개별 $t$로 보면 냉각수 온도다). 같은 변수의 "설명력"이 순서에 따라 달라지는 것은 변수들이 상관되어 있기 때문이다. 결정계수를 변수별로 나누어 기여도를 말할 때 주의해야 하는 이유다.

일반적인 선형 가설 $H_0: \mathbf{C}\boldsymbol\beta = \mathbf{d}$($\mathbf{C}$는 $q \times p$, 계수 $q$)도 같은 틀로 검정한다.

$$
F = \frac{(\mathbf{Cb} - \mathbf{d})'[\mathbf{C}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}']^{-1}(\mathbf{Cb} - \mathbf{d})/q}{s^2} \sim F(q, n - p)
$$

분자는 제약 아래 최소제곱으로 적합한 축소모형과 완전모형의 SSE 차이와 같다. 유도는 [5편](/posts/reg-05-quadratic-forms)에서 한다. $H_0: \beta_1 = \beta_2$나 $H_0: \beta_1 + \beta_2 = 1$ 같은 가설이 이 형태다.

## 7. 표준화 회귀계수

계수의 크기는 변수의 단위에 따라 달라서 직접 비교할 수 없다. 모든 변수를 표준화(평균 0, 표준편차 1)해 적합하면 $b_j^* = b_j\,s_{x_j}/s_y$를 얻는다. 표준화된 자료에서 $\mathbf{X}'\mathbf{X}/(n - 1)$은 설명변수의 상관행렬 $\mathbf{R}_{xx}$가 되어

$$
\mathbf{b}^* = \mathbf{R}_{xx}^{-1}\mathbf{r}_{xy}
$$

이다. 이 표현은 [7편](/posts/reg-07-multicollinearity)의 분산팽창인자 $\text{VIF}_j = (\mathbf{R}_{xx}^{-1})_{jj}$와 [11편](/posts/reg-11-ridge-lasso-stein)의 능형회귀에서 다시 쓴다. 표준화 계수로 변수의 "중요도"를 말하는 것도 변수들이 상관되어 있으면 위험하다는 점은 순차 제곱합과 같다.

```r title="표준화 회귀계수"
Z <- scale(d)
Rxx <- cor(d[, 1:3]); rxy <- cor(d[, 1:3], d$stack.loss)
cbind(상관행렬식 = drop(solve(Rxx, rxy)), 표준화자료lm = coef(lm(stack.loss ~ ., data = as.data.frame(Z)))[-1],
      변환식 = coef(fit)[-1] * apply(d[, 1:3], 2, sd) / sd(y))
```

```text
           상관행렬식 표준화자료lm    변환식
Air.Flow     0.645048     0.645048  0.645048
Water.Temp   0.402502     0.402502  0.402502
Acid.Conc.  -0.080141    -0.080141 -0.080141
```

## 비교

| | 단순회귀 | 중회귀 |
|---|---|---|
| 추정량 | $S_{xy}/S_{xx}$ | $(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{y}$ |
| $\text{Var}(b_j)$ | $\sigma^2/S_{xx}$ | $\sigma^2/[S_{jj}(1 - R_j^2)]$ |
| 오차분산 자유도 | $n - 2$ | $n - p$ |
| 계수의 의미 | $x$의 효과 + 상관된 변수의 효과 | 다른 변수를 고정한 효과 |
| 전체 F와 $t$ | $F = t^2$ | 다를 수 있음 |

| 제곱합 | 정의 | 합 = SSR | 순서 의존 | 검정 |
|---|---|---|---|---|
| 순차(Type I) | 앞 변수들이 있을 때의 추가분 | 예 | 예 | 순차적 모형 구축 |
| 부분(Type II·III) | 나머지 전부가 있을 때의 추가분 | 아니오 | 아니오 | 개별 $t^2$과 같음 |

## 정리

- $\mathbf{b} = (\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{y}$, $\text{Cov}(\mathbf{b}) = \sigma^2(\mathbf{X}'\mathbf{X})^{-1}$, $s^2 = \text{SSE}/(n - p)$.
- 가우스-마르코프: $\text{Cov}(\tilde{\boldsymbol\beta}) = \text{Cov}(\mathbf{b}) + \sigma^2\mathbf{DD}'$. 모든 일차결합에서 최소분산이다.
- FWL: $b_j$는 다른 변수를 걷어 낸 잔차끼리의 기울기다. 추가변수그림으로 확인한다.
- 개별 $t$, 전체 F, 부분 F는 각각 다른 질문이다. $R^2$은 변수를 넣으면 줄지 않으므로 $R_a^2$으로 비교한다.
- 순차 제곱합은 순서에 따라 다르다. 직교 설계에서만 순서가 무관하다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Kutner, M. H. 외, *Applied Linear Statistical Models*, 5th ed., 5~7장.
- Brownlee, K. A. (1965). *Statistical Theory and Methodology in Science and Engineering*, 2nd ed., Wiley (stackloss 자료).
