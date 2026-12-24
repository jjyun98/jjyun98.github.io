---
title: '회귀분석 - 포아송회귀와 로그선형모형'
published: 2026-11-27
draft: false
description: '계수자료의 포아송회귀(로그연결, 오프셋, 과대산포와 준가능도·음이항), 분할표의 표집 방식(포아송·다항·곱다항)과 가능도의 동등성, 이원표의 독립·포화 로그선형모형, 삼원표의 계층적 모형(상호독립, 결합독립, 조건부독립, 동질연관)과 오즈비 해석, 모형 선택, 로지스틱회귀와의 관계를 정리한다.'
series: '회귀분석'
seriesOrder: 13
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 11주 범위다. [12편](/posts/reg-12-glm-logistic)의 GLM에서 포아송분포와 로그연결을 고르면 계수자료의 회귀가 되고, 분할표의 칸 도수에 이 모형을 적용하면 **로그선형모형**이 된다. 로그선형모형은 반응과 설명변수를 구별하지 않고 범주형 변수들 사이의 연관 구조(독립, 조건부독립)를 모형화한다. 예시는 `MASS::Insurance`(자동차 보험 청구 건수)와 R의 `UCBAdmissions`(버클리 대학원 입학 자료)다. 포아송회귀의 응용은 [생명과학통계 포아송 회귀](/posts/biostat-poisson-glm)에도 있다.

```r title="환경 설정"
options(digits = 4)
library(MASS)
```

## 1. 포아송회귀

### 1.1 모형

$y_i \sim \text{Poisson}(\mu_i)$, $\log\mu_i = \mathbf{x}_i'\boldsymbol\beta$. 로그는 포아송의 정준연결이므로 스코어 방정식은 $\mathbf{X}'(\mathbf{y} - \hat{\boldsymbol\mu}) = \mathbf{0}$이다. 절편이 있으면 $\sum y_i = \sum\hat\mu_i$로 관측 총수와 적합 총수가 같다. 계수 $\beta_j$는 $x_j$가 한 단위 커질 때 평균 도수의 **로그 비율**이고 $e^{\beta_j}$는 비율(rate ratio)이다.

### 1.2 오프셋

관측 기간이나 위험 노출량 $t_i$가 다르면 관심 대상은 도수가 아니라 비율 $\mu_i/t_i$다. $\log(\mu_i/t_i) = \mathbf{x}_i'\boldsymbol\beta$로 두면

$$
\log\mu_i = \log t_i + \mathbf{x}_i'\boldsymbol\beta
$$

이다. $\log t_i$는 계수가 1로 고정된 설명변수로, **오프셋**이라 한다. 보험 청구 건수를 가입자 수로, 발병 건수를 인년(person-year)으로 나누는 경우다.

### 1.3 과대산포

포아송은 $\text{Var}(y) = \mu$를 강제한다. 실제 계수자료는 관측되지 않은 이질성 때문에 분산이 평균보다 큰 경우가 많다(**과대산포**). 과대산포가 있으면 계수 추정은 여전히 일치추정이지만 표준오차가 과소추정되어 검정이 지나치게 유의해진다. 진단은 $\hat\phi = X^2/(n - p)$(또는 편차/자유도)가 1보다 훨씬 큰지 본다. 대처는 둘이다.

- **준가능도:** $\text{Var}(y) = \phi\mu$로 두고 $\hat\phi$로 표준오차를 $\sqrt{\hat\phi}$배 키운다. 추정값은 포아송과 같다.
- **음이항회귀:** $y \mid u \sim \text{Poisson}(u\mu)$, $u \sim \text{Gamma}$(평균 1, 분산 $1/\theta$)로 두면 주변분포가 음이항이고 $\text{Var}(y) = \mu + \mu^2/\theta$이다.

```r title="보험 청구: 가입자 수를 오프셋으로"
ins <- Insurance
pf <- glm(Claims ~ District + Group + Age + offset(log(Holders)), family = poisson, data = ins)
round(cbind(계수 = coef(pf), 비율 = exp(coef(pf))), 3)
c(편차 = deviance(pf), 자유도 = df.residual(pf),
  phi_피어슨 = sum(residuals(pf, "pearson")^2) / df.residual(pf))
```

```text
              계수  비율
(Intercept) -1.811 0.164
District2    0.026 1.026
District3    0.039 1.039
District4    0.234 1.264
Group.L      0.430 1.537
Group.Q      0.005 1.005
Group.C     -0.029 0.971
Age.L       -0.394 0.674
Age.Q        0.000 1.000
Age.C       -0.017 0.983
      편차     자유도 phi_피어슨 
   51.4200    54.0000     0.9005
```

편차가 자유도와 비슷하고 $\hat\phi \approx 1$이라 과대산포가 거의 없다. 나이(`Age`)와 차종(`Group`)은 순서형 요인이라 R이 다항 대비(`.L`, `.Q`, `.C`)로 코딩했다. 선형 성분(`.L`)을 보면 나이가 많을수록 청구율이 줄고, 차량 등급이 높을수록 늘어난다.

## 2. 분할표와 표집 방식

$I \times J$ 표의 칸 도수 $n_{ij}$는 표를 어떻게 모았느냐에 따라 세 모형이 가능하다.

| 표집 | 고정된 것 | 분포 |
|---|---|---|
| 포아송 | 없음 | 각 칸이 독립 포아송$(\mu_{ij})$ |
| 다항 | 총합 $n$ | 다항$(n; \pi_{ij})$ |
| 곱다항 | 행 합 $n_{i+}$ | 행마다 독립 다항 |

독립 포아송을 총합이 $n$이라는 조건으로 바꾸면 다항이 되고, 행 합을 조건으로 하면 곱다항이 된다. 그래서 **포아송 가능도에서 해당 합에 대응하는 모수(절편이나 행 주효과)를 모형에 넣기만 하면**, 세 표집에서 나머지 모수의 MLE와 편차가 모두 같다. 실제로는 언제나 포아송 GLM으로 적합하면 된다. 스코어 방정식 $\mathbf{X}'(\mathbf{y} - \hat{\boldsymbol\mu}) = \mathbf{0}$ 때문에 모형에 포함된 주변 합은 자동으로 관측값과 일치한다.

## 3. 이원표의 로그선형모형

**독립모형.** $X$와 $Y$가 독립이면 $\mu_{ij} = n\pi_{i+}\pi_{+j}$이므로

$$
\log\mu_{ij} = \lambda + \lambda_i^X + \lambda_j^Y
$$

이다. 식별을 위해 기준 범주 제약($\lambda_1^X = \lambda_1^Y = 0$)이나 합 제약($\sum_i\lambda_i^X = 0$)을 둔다. MLE는 $\hat\mu_{ij} = n_{i+}n_{+j}/n$으로, 카이제곱 독립성 검정의 기대도수와 같다.

**포화모형.** 교호작용 항을 더한 $\log\mu_{ij} = \lambda + \lambda_i^X + \lambda_j^Y + \lambda_{ij}^{XY}$는 모수가 $IJ$개로 칸 수와 같아 $\hat\mu_{ij} = n_{ij}$이다. 교호작용 모수는 오즈비와 직결된다. 2×2 표에서 기준 범주 제약을 쓰면

$$
\log\theta = \log\frac{\mu_{11}\mu_{22}}{\mu_{12}\mu_{21}} = \lambda_{22}^{XY}
$$

이다. 독립성 검정은 $H_0: \lambda_{ij}^{XY} = 0$의 가능도비 검정이고, 통계량은 독립모형의 편차

$$
G^2 = 2\sum_{ij}n_{ij}\log\frac{n_{ij}}{\hat\mu_{ij}} \;\dot\sim\; \chi^2((I - 1)(J - 1))
$$

이다. 피어슨 $X^2 = \sum(n_{ij} - \hat\mu_{ij})^2/\hat\mu_{ij}$와 점근적으로 같다.

## 4. 삼원표

### 4.1 계층적 모형

변수 $X, Y, Z$의 $I \times J \times K$ 표에서 포화모형은

$$
\log\mu_{ijk} = \lambda + \lambda_i^X + \lambda_j^Y + \lambda_k^Z + \lambda_{ij}^{XY} + \lambda_{ik}^{XZ} + \lambda_{jk}^{YZ} + \lambda_{ijk}^{XYZ}
$$

이다. **계층 원칙**(고차항이 있으면 그것에 포함된 저차항도 모두 있다)을 지키는 모형은 가장 높은 항들만으로 표기한다. 예를 들어 $(XY, Z)$는 $\lambda^{XY}$와 그 하위 항, 그리고 $\lambda^Z$를 포함한 모형이다.

| 모형 | 기호 | 뜻 | 자유도 ($2\times2\times K$가 아닌 일반) |
|---|---|---|---|
| 상호독립 | $(X, Y, Z)$ | 세 변수가 모두 독립 | $IJK - I - J - K + 2$ |
| 결합독립 | $(XY, Z)$ | $Z$가 $(X, Y)$ 쌍과 독립 | $(IJ - 1)(K - 1)$ |
| 조건부독립 | $(XZ, YZ)$ | $Z$가 주어지면 $X$와 $Y$가 독립 | $K(I - 1)(J - 1)$ |
| 동질연관 | $(XY, XZ, YZ)$ | $X$-$Y$ 조건부 오즈비가 $Z$의 모든 수준에서 같음 | $(I - 1)(J - 1)(K - 1)$ |
| 포화 | $(XYZ)$ | 조건부 오즈비가 $Z$에 따라 다름 | 0 |

![세 변수를 점으로, 연관항을 선으로 나타낸 그래프. 상호독립은 선이 없고, 결합독립은 XY, 조건부독립은 XZ와 YZ, 동질연관은 세 선이 모두 있다](./figures/fig-reg-loglinear-graphs.svg)

### 4.2 오즈비로 해석하기

$(XZ, YZ)$ 모형에는 $\lambda^{XY}$가 없으므로, $Z$의 각 수준에서 $X$-$Y$의 **조건부 오즈비**가 1이다. 그러나 $Z$를 합쳐 만든 $X$-$Y$ **주변표**의 오즈비는 1이 아닐 수 있다. $X$와 $Y$가 모두 $Z$와 연관되어 있으면, $Z$를 무시할 때 가짜 연관이 생긴다. 이것이 **심슨의 역설**의 구조다. 주변표로 합쳐도 조건부 연관이 보존되려면(접힘 가능성) $Z$가 $X$나 $Y$ 중 하나와 조건부독립이어야 한다.

$(XY, XZ, YZ)$ 모형에서는 조건부 로그 오즈비가 $\lambda_{22}^{XY}$(2×2×$K$, 기준 범주 제약)로 $Z$와 무관하다. 이 모형은 닫힌 형태의 MLE가 없어 IRLS(또는 반복비례적합)로 푼다.

### 4.3 UC 버클리 입학 자료

`UCBAdmissions`는 1973년 버클리 대학원 6개 학과(Dept)의 지원자를 성별(Gender)과 합격 여부(Admit)로 나눈 2×2×6 표다.

```r title="주변표: 남성의 합격률이 높다"
ucb <- as.data.frame(UCBAdmissions)
mt <- xtabs(Freq ~ Gender + Admit, data = ucb)
mt; round(prop.table(mt, 1), 3)
c(주변_오즈비 = (mt[1, 1] * mt[2, 2]) / (mt[1, 2] * mt[2, 1]))
```

```text
        Admit
Gender   Admitted Rejected
  Male       1198     1493
  Female      557     1278
        Admit
Gender   Admitted Rejected
  Male      0.445    0.555
  Female    0.304    0.696
주변_오즈비 
      1.841
```

```r title="학과별 조건부 오즈비 (남성 합격 오즈 / 여성 합격 오즈)"
or_k <- apply(UCBAdmissions, 3, function(t) (t[1, 1] * t[2, 2]) / (t[1, 2] * t[2, 1]))
round(or_k, 3)
```

```text
    A     B     C     D     E     F 
0.349 0.803 1.133 0.921 1.222 0.828
```

주변표에서는 남성의 합격 오즈가 여성의 약 1.84배다. 그러나 학과별로 보면 A학과에서는 오즈비가 0.35로 오히려 여성이 유리하고, 나머지 학과에서는 1 근처다. 여성이 합격률이 낮은 학과(C~F)에 더 많이 지원했기 때문이다. 즉 학과가 성별, 합격 모두와 연관되어 있다.

```r title="계층적 로그선형모형 비교"
m <- list(
  `(A, G, D)` = glm(Freq ~ Admit + Gender + Dept, family = poisson, data = ucb),
  `(AD, GD)` = glm(Freq ~ Admit * Dept + Gender * Dept, family = poisson, data = ucb),
  `(AG, AD, GD)` = glm(Freq ~ (Admit + Gender + Dept)^2, family = poisson, data = ucb),
  `(AGD)` = glm(Freq ~ Admit * Gender * Dept, family = poisson, data = ucb))
tab <- t(sapply(m, function(f) c(G2 = deviance(f), df = df.residual(f),
                                 p = pchisq(deviance(f), df.residual(f), lower.tail = FALSE), AIC = AIC(f))))
round(tab, 3)
```

```text
                  G2 df     p    AIC
(A, G, D)    2097.67 16 0.000 2272.7
(AD, GD)       21.74  6 0.001  216.8
(AG, AD, GD)   20.20  5 0.001  217.3
(AGD)           0.00  0 0.000  207.1
```

상호독립은 전혀 맞지 않는다. 성별과 합격이 학과가 주어지면 독립이라는 조건부독립 $(AD, GD)$의 $G^2$는 21.7(자유도 6)로, 주변 연관 대부분이 학과로 설명되지만 완전히 맞지는 않는다. 동질연관 $(AG, AD, GD)$를 더해도 $G^2$가 20.2로 거의 줄지 않는다. 남은 적합결여는 "모든 학과에서 성별 효과가 같다"는 가정의 실패, 곧 A학과의 오즈비만 0.35로 다른 데서 온다. 포화모형은 자유도가 0이라 $p$값이 의미가 없다(표에 0으로 나온 것).

```r title="A학과를 뺀 5개 학과에서 조건부독립 (AD, GD)"
ucb5 <- subset(ucb, Dept != "A")
f5 <- glm(Freq ~ Admit * Dept + Gender * Dept, family = poisson, data = ucb5)
c(G2 = deviance(f5), df = df.residual(f5), p = pchisq(deviance(f5), df.residual(f5), lower.tail = FALSE))
```

```text
    G2     df      p 
2.6815 5.0000 0.7489
```

A학과를 빼면 조건부독립 모형이 잘 맞는다($G^2 = 2.68$, 자유도 5, $p = 0.75$). 결론은 "학과를 고려하면 성별에 따른 합격 차이의 증거가 없고, A학과에서는 오히려 여성이 유리하다"이다. 주변표의 1.84배는 학과 선택의 차이가 만든 것이다.

## 5. 로지스틱회귀와의 관계

한 변수(예: 합격 여부 $A$)를 반응으로 보면 로그선형모형은 로지스틱회귀와 같아진다. $(AG, AD, GD)$ 모형에서 각 (성별, 학과) 칸의 합격 로짓은

$$
\log\frac{\mu_{1jk}}{\mu_{2jk}} = (\lambda_1^A - \lambda_2^A) + (\lambda_{1j}^{AG} - \lambda_{2j}^{AG}) + (\lambda_{1k}^{AD} - \lambda_{2k}^{AD})
$$

로 성별과 학과의 주효과만 있는 로지스틱회귀다. $GD$ 항은 로짓에서 사라진다. 설명변수 사이의 연관은 로지스틱회귀에서 조건으로 주어지는 부분이기 때문이다. 따라서 **로지스틱회귀 = 설명변수끼리의 모든 연관을 포함한 로그선형모형**이고, 두 적합의 성별 계수와 편차가 같다. 반응이 분명하면 로지스틱회귀가 해석이 쉽고, 변수들을 대칭으로 볼 때는 로그선형모형이 자연스럽다.

```r title="같은 모형: 로그선형 (AG, AD, GD)와 로지스틱 Admit ~ Gender + Dept"
lg <- glm(cbind(Admitted, Rejected) ~ Gender + Dept, family = binomial,
          data = reshape(ucb, idvar = c("Gender", "Dept"), timevar = "Admit", direction = "wide",
                         v.names = "Freq") |> setNames(c("Gender", "Dept", "Admitted", "Rejected")))
c(로그선형_성별 = -coef(m[["(AG, AD, GD)"]])[["AdmitRejected:GenderFemale"]],
  로지스틱_성별 = coef(lg)[["GenderFemale"]],
  편차_로그선형 = deviance(m[["(AG, AD, GD)"]]), 편차_로지스틱 = deviance(lg))
```

```text
로그선형_성별 로지스틱_성별 편차_로그선형 편차_로지스틱 
      0.09987       0.09987      20.20428      20.20428
```

두 적합의 성별 계수(여성의 합격 로그 오즈비 0.10, 오즈비 1.10)와 편차가 같다. 학과를 보정하면 여성의 합격 오즈가 오히려 약간 높지만 유의하지 않다.

## 비교

| | 포아송회귀 | 로그선형모형 | 로지스틱회귀 |
|---|---|---|---|
| 반응 | 계수 | 칸 도수 | 이진·이항 |
| 변수의 역할 | 반응 vs 설명 | 대칭 | 반응 vs 설명 |
| 연결 | 로그 | 로그 | 로짓 |
| 계수의 의미 | 로그 비율 | 교호작용 = 로그 오즈비 | 로그 오즈비 |
| 적합도 | 편차 | $G^2$, $X^2$ | 이항자료면 편차 |

| 삼원표 모형 | 조건부 $X$-$Y$ 오즈비 | 주변 $X$-$Y$ 오즈비 |
|---|---|---|
| $(XZ, YZ)$ | 모든 $Z$에서 1 | 1이 아닐 수 있음 (심슨) |
| $(XY, Z)$ | 모든 $Z$에서 같음 | 조건부와 같음 (접힘 가능) |
| $(XY, XZ, YZ)$ | 모든 $Z$에서 같음 | 다를 수 있음 |
| $(XYZ)$ | $Z$마다 다름 | |

## 정리

- 포아송회귀는 로그연결 GLM이다. 노출량이 다르면 $\log t$를 오프셋으로 넣고, 과대산포는 $\hat\phi$로 진단해 준가능도나 음이항으로 처리한다.
- 포아송·다항·곱다항 표집은 고정된 합에 대응하는 항을 넣으면 같은 MLE를 준다. 분할표는 포아송 GLM으로 적합한다.
- 로그선형모형의 교호작용 모수는 (조건부) 로그 오즈비다. 계층적 모형은 독립 구조를 표현한다.
- 조건부독립이어도 주변표에는 연관이 나타날 수 있다(심슨의 역설). 로지스틱회귀는 설명변수끼리의 연관을 모두 포함한 로그선형모형과 같다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Agresti, A. (2013). *Categorical Data Analysis*, 3rd ed., Wiley, 9장.
- Bickel, P. J., Hammel, E. A., O'Connell, J. W. (1975). Sex bias in graduate admissions: Data from Berkeley. *Science*, 187, 398–404.
