---
title: '회귀분석 - 중도절단자료에 대한 회귀'
published: 2026-11-29
draft: false
description: '중도절단의 종류와 독립 중도절단 가정, 생존함수·위험함수·누적위험함수의 관계, 중도절단 가능도, 카플란-마이어 추정량과 그린우드 분산, 가속수명모형(와이블·로그정규), 콕스 비례위험모형의 부분가능도 유도와 동점 처리, 로그순위 검정과의 관계, 비례위험 가정 점검, 중도절단된 반응의 선형회귀(버클리-제임스 추정량)를 정리한다.'
series: '회귀분석'
seriesOrder: 15
tags: ['통계학', '회귀분석', '생존분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 15주 범위(생존함수, 중도절단, 칵스회귀, 선형회귀)다. 반응이 사건까지의 시간이고 일부 관측은 "적어도 이 시간까지는 사건이 없었다"만 알려져 있을 때(**중도절단**), 최소제곱은 쓸 수 없다. 중도절단된 값을 관측값으로 쓰면 과소추정되고, 빼면 긴 생존 시간을 체계적으로 버리게 된다. 이 글은 회귀의 관점에서 세 접근을 정리한다. (1) 분포를 가정하고 가능도를 쓰는 **가속수명모형**, (2) 기저위험을 비워 두는 **콕스 비례위험모형**, (3) 선형회귀 틀을 유지하는 **버클리-제임스 추정량**이다. 예시는 `survival::lung`(진행성 폐암 환자 228명)이다. 응용 중심의 정리는 [생명과학통계 생존분석](/posts/biostat-survival-analysis)과 [데이터 마이닝 생존분석](/posts/dm-survival)에 있다.

```r title="환경 설정"
options(digits = 4)
library(survival)
lu <- na.omit(lung[, c("time", "status", "age", "sex", "ph.ecog")])
lu$event <- as.integer(lu$status == 2)          # 1 = 사망, 0 = 중도절단
lu$sex <- factor(lu$sex, labels = c("남", "여"))
c(n = nrow(lu), 사망 = sum(lu$event), 중도절단 = sum(1 - lu$event))
```

```text
       n     사망 중도절단 
     227      164       63
```

## 1. 중도절단과 생존 분포

### 1.1 중도절단의 종류

참 생존시간 $T_i$와 중도절단 시간 $C_i$ 중 작은 것 $Y_i = \min(T_i, C_i)$와 지시변수 $\delta_i = I(T_i \le C_i)$를 관측한다(**오른쪽 중도절단**).

- **제1형:** 연구 종료 시점이 미리 정해져 있다($C_i = c$).
- **제2형:** 미리 정한 $r$번째 사건이 일어나면 종료한다.
- **임의 중도절단:** 등록 시점이 달라 추적 기간이 제각각이거나, 중도 탈락한다.

모든 방법의 핵심 가정은 **독립(비정보적) 중도절단**이다. 공변량이 주어졌을 때 $T$와 $C$가 독립이어서, 중도절단된 사람이 같은 시점에 위험집합에 남은 사람과 같은 위험을 가진다는 것이다. 상태가 나빠져 탈락한 환자가 많으면 이 가정이 깨지고, 어떤 방법으로도 자료만으로는 확인할 수 없다.

### 1.2 생존함수와 위험함수

$$
S(t) = P(T > t), \qquad h(t) = \lim_{\Delta \to 0}\frac{P(t \le T < t + \Delta \mid T \ge t)}{\Delta} = \frac{f(t)}{S(t)}, \qquad H(t) = \int_0^th(u)\,du
$$

$h(t)$는 $t$까지 살아남은 사람의 순간 사건률이다. $h = -\frac{d}{dt}\log S$이므로

$$
S(t) = \exp\{-H(t)\}
$$

이다. 지수분포는 $h(t) = \lambda$(상수), 와이블분포는 $h(t) = \lambda\gamma t^{\gamma - 1}$($\gamma > 1$이면 증가, $< 1$이면 감소)이다.

### 1.3 중도절단 가능도

사건이 관측되면($\delta_i = 1$) 그 시점의 밀도 $f(y_i)$가, 중도절단되면($\delta_i = 0$) "그보다 오래 산다"는 확률 $S(y_i)$가 가능도에 기여한다. 독립 중도절단이면 $C$의 분포는 $T$의 모수를 포함하지 않으므로 빠지고

$$
L = \prod_if(y_i)^{\delta_i}S(y_i)^{1 - \delta_i} = \prod_ih(y_i)^{\delta_i}S(y_i)
$$

이다. 지수분포에서는 $L = \lambda^{d}e^{-\lambda\sum y_i}$($d = \sum\delta_i$, 사건 수)이므로 $\hat\lambda = d/\sum y_i$, 곧 **사건 수 / 총 관찰 시간**이다. 중도절단된 관측도 관찰 시간으로 분모에 기여한다.

## 2. 카플란-마이어 추정량

서로 다른 사건 시점 $t_{(1)} < \cdots < t_{(k)}$에서 $n_j$를 위험집합의 크기(그 직전까지 사건도 중도절단도 없던 사람 수), $d_j$를 사건 수라 하면

$$
\hat S(t) = \prod_{t_{(j)} \le t}\left(1 - \frac{d_j}{n_j}\right)
$$

이다. $S(t) = \prod P(T > t_{(j)} \mid T \ge t_{(j)})$로 조건부 생존확률을 곱해 나가는 **곱한계 추정량**이다. 각 조건부 확률을 위험집합에서의 비율로 추정하므로, 중도절단된 사람은 중도절단 시점까지 분모에 들어가고 그 뒤로 빠진다. 사건 시점에만 위험이 있고 나머지에서는 0인 이산 분포 중에서 중도절단 가능도를 최대화하는 **비모수 MLE**이기도 하다.

**그린우드 공식.** $\log\hat S(t) = \sum\log(1 - \hat q_j)$이고 각 $\hat q_j = d_j/n_j$를 근사적으로 독립인 이항비율로 보고 델타방법을 쓰면

$$
\widehat{\text{Var}}[\hat S(t)] = \hat S(t)^2\sum_{t_{(j)} \le t}\frac{d_j}{n_j(n_j - d_j)}
$$

이다. 구간은 0과 1 밖으로 나가지 않도록 $\log(-\log S)$ 척도에서 만들어 되돌리는 것이 보통이다.

```r title="성별 카플란-마이어 곡선과 중앙 생존시간"
km <- survfit(Surv(time, event) ~ sex, data = lu)
summary(km)$table[, c("records", "events", "median", "0.95LCL", "0.95UCL")]
survdiff(Surv(time, event) ~ sex, data = lu)
```

```text
       records events median 0.95LCL 0.95UCL
sex=남     137    111    270     218     320
sex=여      90     53    426     348     550
Call:
survdiff(formula = Surv(time, event) ~ sex, data = lu)

         N Observed Expected (O-E)^2/E (O-E)^2/V
sex=남 137      111       91      4.42        10
sex=여  90       53       73      5.50        10

 Chisq= 10  on 1 degrees of freedom, p= 0.002
```

```r base title="성별 카플란-마이어 곡선"
plot(km, col = c("steelblue", "firebrick"), lwd = 2, conf.int = FALSE, mark.time = TRUE,
     xlab = "일", ylab = "생존확률")
legend("topright", c("남", "여"), col = c("steelblue", "firebrick"), lwd = 2, bty = "n")
```
![카플란-마이어 곡선](./images/km.png)

중앙 생존시간은 남성 270일, 여성 426일이다. 로그순위 검정은 $\chi^2 = 10$(자유도 1), $p = 0.002$로 두 곡선이 다르다. 여성은 관측 사건 53건이 기대 73건보다 적다.

## 3. 가속수명모형

선형회귀를 로그 시간에 적용하되 오차분포를 정하고 중도절단 가능도로 추정한다.

$$
\log T_i = \mathbf{x}_i'\boldsymbol\beta + \sigma W_i
$$

$W$가 표준 극값분포이면 $T$는 와이블, 표준정규이면 로그정규, 로지스틱이면 로그로지스틱이다. 생존함수로 쓰면 $S(t \mid \mathbf{x}) = S_0(te^{-\mathbf{x}'\boldsymbol\beta})$로, 공변량이 **시간의 척도를 늘이거나 줄인다**. $e^{\beta_j}$는 시간 비(time ratio)다. $\beta_j > 0$이면 생존 시간이 $e^{\beta_j}$배로 늘어난다(**가속수명모형, AFT**).

와이블 AFT에서 위험함수는 $h(t \mid \mathbf{x}) = h_0(t)\exp(-\mathbf{x}'\boldsymbol\beta/\sigma)$로 쓸 수 있어 비례위험모형이기도 하다. 와이블(지수 포함)은 두 모형 족에 동시에 속하는 유일한 분포족이다. 이때 비례위험 계수는 $-\boldsymbol\beta/\sigma$다.

```r title="와이블과 로그정규 AFT"
wb <- survreg(Surv(time, event) ~ age + sex + ph.ecog, data = lu, dist = "weibull")
ln <- survreg(Surv(time, event) ~ age + sex + ph.ecog, data = lu, dist = "lognormal")
round(cbind(와이블 = coef(wb), 시간비 = exp(coef(wb)), 로그정규 = coef(ln)), 4)
c(와이블_scale = wb$scale, 로그정규_scale = ln$scale, AIC_와이블 = AIC(wb), AIC_로그정규 = AIC(ln))
```

```text
             와이블   시간비 로그정규
(Intercept)  6.6745 791.9718   7.0167
age         -0.0075   0.9926  -0.0192
sex여        0.4011   1.4935   0.5220
ph.ecog     -0.3396   0.7120  -0.3556
  와이블_scale 로그정규_scale     AIC_와이블   AIC_로그정규 
        0.7311         1.0286      2274.8775      2303.7637
```

## 4. 콕스 비례위험모형

### 4.1 모형

$$
h(t \mid \mathbf{x}) = h_0(t)\exp(\mathbf{x}'\boldsymbol\beta)
$$

기저위험 $h_0(t)$의 형태는 지정하지 않는다(**준모수 모형**). 두 사람의 위험비 $h(t \mid \mathbf{x}_1)/h(t \mid \mathbf{x}_2) = \exp\{(\mathbf{x}_1 - \mathbf{x}_2)'\boldsymbol\beta\}$가 시간과 무관하게 일정하다는 것이 **비례위험 가정**이다. $e^{\beta_j}$는 위험비다. 절편이 없는 이유는 $h_0$에 흡수되기 때문이다.

### 4.2 부분가능도

동점이 없다고 하자. $j$번째 사건 시점 $t_{(j)}$에 위험집합 $R_j$가 있을 때, "사건이 하나 일어났다"는 조건 아래 그 사람이 바로 $i_j$일 조건부 확률은

$$
\frac{h(t_{(j)} \mid \mathbf{x}_{i_j})}{\sum_{l \in R_j}h(t_{(j)} \mid \mathbf{x}_l)} = \frac{\exp(\mathbf{x}_{i_j}'\boldsymbol\beta)}{\sum_{l \in R_j}\exp(\mathbf{x}_l'\boldsymbol\beta)}
$$

이다. $h_0(t_{(j)})$가 분자와 분모에서 약분된다. 사건 시점마다 이것을 곱한 것이 콕스의 **부분가능도**다.

$$
L_p(\boldsymbol\beta) = \prod_{j=1}^k\frac{\exp(\mathbf{x}_{i_j}'\boldsymbol\beta)}{\sum_{l \in R_j}\exp(\mathbf{x}_l'\boldsymbol\beta)}
$$

완전한 가능도가 아니지만 보통의 가능도처럼 최대화하고, 정보행렬의 역행렬로 분산을 구하며, 가능도비·왈드·스코어 검정을 할 수 있다(일치성과 점근정규성이 증명되어 있다). 스코어 함수는

$$
U(\boldsymbol\beta) = \sum_j\left[\mathbf{x}_{i_j} - \bar{\mathbf{x}}_j(\boldsymbol\beta)\right], \qquad \bar{\mathbf{x}}_j(\boldsymbol\beta) = \frac{\sum_{l \in R_j}\mathbf{x}_le^{\mathbf{x}_l'\boldsymbol\beta}}{\sum_{l \in R_j}e^{\mathbf{x}_l'\boldsymbol\beta}}
$$

로, 사건이 난 사람의 공변량과 위험집합의 가중평균의 차이를 모두 더한 것이다. 이 차이들이 **쇤펠트 잔차**다.

**로그순위 검정과의 관계.** 공변량이 집단 지시변수 하나일 때, $\beta = 0$에서의 스코어 검정은 각 사건 시점에서 "관측 사건 수 − 기대 사건 수"를 더한 로그순위 검정과 같다(동점은 적절히 처리).

**동점.** 같은 시점에 사건이 여럿이면 분모를 어떻게 만드느냐에 따라 **브레슬로**(모든 동점자를 같은 위험집합에서 뽑는 것처럼 근사)와 **에프론**(동점자가 차례로 빠지는 것을 평균으로 근사) 방법이 있다. 에프론이 더 정확하고 R의 기본값이다.

**기저 누적위험.** $\hat{\boldsymbol\beta}$를 대입한 브레슬로 추정량 $\hat H_0(t) = \sum_{t_{(j)} \le t}d_j/\sum_{l \in R_j}e^{\mathbf{x}_l'\hat{\boldsymbol\beta}}$로 개인별 생존곡선 $\hat S(t \mid \mathbf{x}) = \exp\{-\hat H_0(t)e^{\mathbf{x}'\hat{\boldsymbol\beta}}\}$을 얻는다. 공변량이 없으면 넬슨-알렌 추정량이 된다.

```r title="부분가능도를 직접 최대화하고 coxph와 비교 (브레슬로 동점 처리)"
Xc <- model.matrix(~ age + sex + ph.ecog, data = lu)[, -1]
negpl <- function(b) {
  eta <- drop(Xc %*% b); ev <- which(lu$event == 1)
  -sum(sapply(ev, function(i) eta[i] - log(sum(exp(eta[lu$time >= lu$time[i]])))))
}
op <- optim(rep(0, ncol(Xc)), negpl, method = "BFGS", hessian = TRUE)
cx <- coxph(Surv(time, event) ~ age + sex + ph.ecog, data = lu, ties = "breslow")
rbind(직접 = op$par, coxph = coef(cx), se_직접 = sqrt(diag(solve(op$hessian))), se_coxph = sqrt(diag(vcov(cx))))
```

```text
              age   sex여 ph.ecog
직접     0.011041 -0.5519  0.4629
coxph    0.011041 -0.5519  0.4629
se_직접  0.009267  0.1677  0.1136
se_coxph 0.009267  0.1677  0.1136
```

```r title="에프론 동점 처리, 위험비와 비례위험 가정 점검"
cx2 <- coxph(Surv(time, event) ~ age + sex + ph.ecog, data = lu)
round(summary(cx2)$conf.int, 3)
cox.zph(cx2)
```

```text
        exp(coef) exp(-coef) lower .95 upper .95
age         1.011      0.989     0.993     1.030
sex여       0.575      1.738     0.414     0.799
ph.ecog     1.590      0.629     1.273     1.986
        chisq df    p
age     0.188  1 0.66
sex     2.305  1 0.13
ph.ecog 2.054  1 0.15
GLOBAL  4.464  3 0.22
```

여성의 사망 위험은 같은 나이와 활동 상태의 남성의 약 0.58배이고, ECOG 활동 점수가 1 높아질 때마다 위험이 약 1.6배가 된다. 나이는 다른 두 변수를 보정하면 유의하지 않다. `cox.zph`는 쇤펠트 잔차와 시간의 상관으로 비례위험 가정을 검정한다. 전체 검정($p$값 GLOBAL 행)에서 위반의 증거가 강하지 않다.

### 4.3 와이블 AFT와의 비교

와이블 AFT의 계수를 $-\hat{\boldsymbol\beta}/\hat\sigma$로 바꾸면 비례위험 계수가 된다. 콕스 모형과 비슷하면 와이블 가정이 크게 어긋나지 않는다는 뜻이다.

```r title="와이블 AFT를 비례위험 척도로 바꿔 콕스와 비교"
round(rbind(콕스 = coef(cx2), 와이블_PH = -coef(wb)[-1] / wb$scale), 4)
```

```text
             age   sex여 ph.ecog
콕스      0.0111 -0.5526  0.4637
와이블_PH 0.0102 -0.5486  0.4646
```

두 모형의 비례위험 계수가 소수 둘째 자리까지 거의 같다. 이 자료에서는 와이블 가정이 잘 맞는다. AIC로도 와이블(2274.9)이 로그정규(2303.8)보다 낫다.

## 5. 중도절단자료의 선형회귀

### 5.1 버클리-제임스 추정량

AFT 모형 $\log T_i = \mathbf{x}_i'\boldsymbol\beta + \varepsilon_i$에서 오차분포를 가정하지 않고 최소제곱의 정신을 유지하는 방법이다. 중도절단된 관측 $Y_i^* = \log y_i$의 참값은 $Y_i^*$보다 크다는 것만 안다. 그래서 그 조건부 기댓값으로 바꾼다.

$$
\tilde Y_i = \delta_iY_i^* + (1 - \delta_i)E[\log T_i \mid \log T_i > Y_i^*] = \delta_iY_i^* + (1 - \delta_i)\left[\mathbf{x}_i'\boldsymbol\beta + E(\varepsilon \mid \varepsilon > e_i)\right]
$$

여기서 $e_i = Y_i^* - \mathbf{x}_i'\boldsymbol\beta$다. 오차분포 $F$를 모르므로 잔차 $(e_i, \delta_i)$에 카플란-마이어를 적용해 $\hat F$를 얻고

$$
\hat E(\varepsilon \mid \varepsilon > e_i) = \frac{\sum_{e_{(k)} > e_i}e_{(k)}\,\Delta\hat F(e_{(k)})}{1 - \hat F(e_i)}
$$

로 추정한다. 다음을 반복한다.

1. 초기값 $\hat{\boldsymbol\beta}^{(0)}$(예: 사건만으로 한 최소제곱).
2. 잔차 $e_i$와 그 카플란-마이어 $\hat F$를 구하고, 중도절단 관측을 $\tilde Y_i$로 대체한다.
3. $\tilde Y$를 $\mathbf{X}$에 최소제곱 회귀해 $\hat{\boldsymbol\beta}^{(t+1)}$을 얻는다.

추정방정식이 계단함수라서 반복이 수렴하지 않고 두 값 사이를 오갈 수 있다. 그때는 그 값들의 평균을 쓰거나 반복 횟수를 정해 둔다. 가장 큰 잔차가 중도절단이면 그 꼬리의 기댓값을 정의할 수 없으므로 마지막 점을 사건으로 간주하는 보정을 쓴다.

```r title="버클리-제임스: 로그 생존시간을 나이, 성별, ECOG에 회귀"
Yl <- log(lu$time); d <- lu$event; Xb <- cbind(1, Xc)
bj_step <- function(b) {
  e <- drop(Yl - Xb %*% b)
  o <- order(e, -d); eo <- e[o]; do <- d[o]; do[length(do)] <- 1   # 가장 큰 잔차는 사건으로
  n <- length(eo); atrisk <- n:1
  S <- cumprod(1 - do / atrisk); dF <- -diff(c(1, S))             # 잔차의 KM 점프
  ytil <- Yl
  for (i in which(d == 0)) {
    k <- eo > e[i]
    if (sum(dF[k]) > 0) ytil[i] <- Xb[i, ] %*% b + sum(eo[k] * dF[k]) / sum(dF[k])   # 가장 큰 잔차면 그대로
  }
  drop(solve(crossprod(Xb), crossprod(Xb, ytil)))
}
b <- drop(solve(crossprod(Xb[d == 1, ]), crossprod(Xb[d == 1, ], Yl[d == 1])))
path <- matrix(NA, 30, length(b))
for (it in 1:30) { b <- bj_step(b); path[it, ] <- b }
bj <- colMeans(path[21:30, ])
round(rbind(마지막10회_범위 = apply(path[21:30, ], 2, function(z) diff(range(z))),
            버클리제임스 = bj, 와이블AFT = coef(wb), 사건만OLS = coef(lm(Yl ~ Xc, subset = d == 1)),
            중도절단무시OLS = coef(lm(Yl ~ Xc))), 4)
```

```text
                (Intercept)     age  sex여 ph.ecog
마지막10회_범위      0.0001  0.0000 0.0001  0.0000
버클리제임스         6.9472 -0.0190 0.4948 -0.3341
와이블AFT            6.6745 -0.0075 0.4011 -0.3396
사건만OLS            6.5009 -0.0171 0.3061 -0.2014
중도절단무시OLS      6.3121 -0.0127 0.2654 -0.2074
```

이 자료에서는 마지막 10회 반복의 변동이 $10^{-4}$ 이하로, 사실상 수렴했다. 중도절단을 무시하고 관찰 시간을 그대로 회귀하거나 사건만 쓰면 절편(기본 생존시간)이 작게 나오고, 성별과 ECOG의 효과도 0 쪽으로 줄어든다. 중도절단된 사람은 대부분 오래 산 사람인데, 이들의 시간을 깎거나 빼 버리기 때문이다. 버클리-제임스와 와이블 AFT는 오차분포 가정이 다르지만 공변량 효과가 비슷하다. 여성은 생존 시간이 $e^{0.40 \sim 0.49} \approx 1.5 \sim 1.6$배 길고, ECOG가 1 높아질 때 생존 시간이 $e^{-0.34} \approx 0.71$배로 줄어든다.

### 5.2 다른 방법

- **토빗 모형:** 오차를 정규로 가정한 중도절단 정규 회귀(로그정규 AFT와 같다). 경제학에서 0에서 절단된 지출 자료에 쓴다.
- **역확률 가중(IPCW):** 사건이 관측된 사람에게 중도절단되지 않을 확률의 역수 $1/\hat G(y_i)$를 가중치로 주고 최소제곱을 한다. $\hat G$는 중도절단 시간의 카플란-마이어다.
- **순위 기반 추정:** 잔차의 로그순위 통계량을 0으로 만드는 $\boldsymbol\beta$를 찾는다(겔한-웨이 추정량).

## 비교

| | 와이블·로그정규 AFT | 콕스 비례위험 | 버클리-제임스 |
|---|---|---|---|
| 모형화 대상 | $\log T$의 평균 | 위험함수 | $\log T$의 평균 |
| 분포 가정 | 오차분포 지정 | 기저위험 비지정 | 오차분포 비지정 |
| 계수 의미 | 시간 비 $e^\beta$ | 위험비 $e^\beta$ | 시간 비 $e^\beta$ |
| 추정 | 중도절단 가능도 | 부분가능도 | 반복 대체 + 최소제곱 |
| 핵심 가정 | 분포 형태 | 비례위험 | 오차가 동일분포, 독립 중도절단 |
| 분산 추정 | 정보행렬 | 정보행렬 | 어려움(붓스트랩) |

## 요약

- 중도절단 가능도는 $\prod f(y_i)^{\delta_i}S(y_i)^{1 - \delta_i}$이고, 독립 중도절단이 필수 가정이다. $S = e^{-H}$.
- 카플란-마이어는 위험집합에서의 조건부 생존 비율을 곱한 비모수 MLE이고, 분산은 그린우드 공식이다.
- AFT는 $\log T$에 대한 선형모형으로 공변량이 시간 척도를 바꾼다. 와이블은 AFT이자 비례위험이다.
- 콕스 모형은 부분가능도에서 기저위험이 약분된다. 스코어는 공변량 − 위험집합 가중평균이고, 집단 하나일 때 로그순위 검정이다.
- 버클리-제임스는 중도절단된 반응을 잔차 카플란-마이어로 구한 조건부 기댓값으로 바꿔 최소제곱을 반복한다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Klein, J. P., Moeschberger, M. L. (2003). *Survival Analysis*, 2nd ed., Springer.
- Cox, D. R. (1972). Regression models and life-tables. *JRSS B*, 34, 187–220.
- Buckley, J., James, I. (1979). Linear regression with censored data. *Biometrika*, 66, 429–436.
- Loprinzi, C. L. 외 (1994). Prospective evaluation of prognostic variables from patient-completed questionnaires. *Journal of Clinical Oncology*, 12, 601–607 (lung 자료).
