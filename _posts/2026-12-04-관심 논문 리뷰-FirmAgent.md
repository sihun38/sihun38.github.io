---
title: "관심 논문 리뷰-FirmAgent"
date: 2026-12-04 13:30:00 +0900
categories: [논문/컨퍼런스]
tags: []
---


**미션 목표** 
보안 분야 탑 컨퍼런스에 게재된 논문 1편을 직접 선정하고, 논문의 문제의식, 핵심 아이디어, 방법론, 평가 결과, 한계, 그리고 앞으로의 확장 가능성까지 포함하여 흐름이 드러나는 리뷰를 작성한다.

---

# 개요

**논문**: FirmAgent: Leveraging Fuzzing to Assist LLM Agents with IoT Firmware Vulnerability Discovery  

**저자**: Jiangan Ji, Chao Zhang, Shuitao Gan, Lin Jian, Hangtian Liu, Tieming Liu, Lei Zheng, Zhipeng Jia  

**학회**: Network and Distributed System Security Symposium (NDSS) 2026 
https://dev.ndss-symposium.org/ndss-paper/firmagent-leveraging-fuzzing-to-assist-llm-agents-with-iot-firmware-vulnerability-discovery/
https://www.ndss-symposium.org/wp-content/uploads/2026-s1943-paper.pdf

해당 논문을 고른 이유는 최근 IoT 해킹에 관심이 생겨서 펌웨어를 분석하면서 사용자 입력이 `system()`까지 흘러가는 커맨드 인젝션을 손으로 추적해 본 적이 있었다([[CVE-2015-2054]]). 그런데 이 논문은 그 과정을 자동화하는 걸 주제로 작성한 논문이라 어떻게 자동화가 가능한지 궁금했다. 또 퍼징 정리 글을 쓰면서 퍼징을 AI로 대체할 수 있을지 궁금했는데, 퍼징이 AI를 돕는 구조를 제안해서 흥미로워서 해당 논문 리뷰를 진행하게 되었다.

---

# 본론

## 배경과 문제의식

공유기, IP 카메라 같은 IoT 기기는 웹 서비스를 외부에 노출하고 있고, 외부 입력(source)이 검증 없이 `system()`, `strcpy()` 같은 위험 함수(sink)까지 흘러가는 테인트 스타일 취약점이 많다. IoT 기기는 업데이트가 잘 되지 않고 같은 펌웨어가 수많은 기기에 깔리기 때문에, 취약점을 정확하고 재현 가능한 형태로 자동 탐지하는 기법이 중요하다.

****
## 연구 배경 및 문제의식

### 주요개념

- IoT 펌웨어는 공유기, IP 카메라 같은 IoT 기기에서 동작하는 소프트웨어로, 대부분 리눅스 기반이며 웹 관리 페이지 같은 서비스를 제공함
- 테인트 분석(Taint Analysis)은 외부 입력이 프로그램 안에서 어디까지 전달되는지 추적하는 분석 기법임
- Source는 사용자 입력이 처음 들어오는 지점, Sink는 `system()`, `strcpy()`처럼 외부 입력이 그대로 들어가면 취약점이 되는 함수.
- Rehosting은 펌웨어를 실제 기기 대신 에뮬레이터에서 실행할 수 있도록 만드는 과정

### 연구 배경

IoT 기기는 웹 서비스를 외부에 노출하는 경우가 많아 공격 표면이 넓다. 특히 외부 입력이 검증 없이 Sink까지 전달되는 테인트 스타일 취약점이 자주 발견되며, 대표적으로 커맨드 인젝션(Commend Injection)과 BOF가 있다. IoT 기기는 펌웨어 업데이트가 잘 이루어지지 않고 같은 펌웨어가 수많은 기기에 설치되기 때문에, 취약점 하나가 많은 기기에 영향을 줄 수 있다. 하지만 정적 분석은 Source를 잘못 판단해 실제로는 취약하지 않은 경로까지 경고하는 오탐이 많고, 취약점을 재현하는 PoC도 만들지 못한다. 반대로 퍼징은 실제로 실행해서 확인하기 때문에 정확하지만, 특정한 값이 있어야만 열리는 부분을 통과하지 못하여 놓치는 취약점이 있다. 최근에는 LLM을 이용한 분석도 등장했지만, 여전히 Source를 정적으로 찾기 때문에 오탐 문제가 남아 있었다.

****
## 핵심 아이디어 및 연구 방법

연구진은 퍼징과 정적 분석이 서로 반대되는 약점을 가진다는 점에 주목하여 이를 바탕으로 퍼징으로 정확한 Source를 찾고, 그 지점부터 LLM 에이전트가 Sink까지 분석하는 FirmAgent를 제안하였다. 이때 LLM을 퍼징 과정 중에 매번 호출하지 않고, 퍼징이 끝난 후 수집된 정보를 한 번에 넘겨준다는 점이 특징이다.

 
**퍼징 기반 정보 수집**

![image-20261204-133029](/assets/posts/%EA%B4%80%EC%8B%AC-%EB%85%BC%EB%AC%B8-%EB%A6%AC%EB%B7%B0-FirmAgent/image-20261204-133029.png)
먼저 Greenhouse라는 도구로 펌웨어의 웹 서비스 하나만 에뮬레이터에서 실행한다. 퍼저가 웹 서비스의 기능에 도달하려면 어떤 URL과 파라미터를 보내야 하는지 알아야 하므로, 퍼징 전에 IDA Pro로 서비스 핸들러의 주소와 파라미터 이름을 미리 분석한다. 퍼징 중에는 Sink에 가까운 코드를 실행하는 입력을 우선적으로 변형한다. 그리고 각 입력에 표시(테인트 태그)를 심어 두고, QEMU 플러그인은 Sink까지 도달할 수 있는 코드만 감시하다가, 표시가 붙은 값이 메모리에 쓰이는 순간의 명령어를 Source로 기록한다.

**LLM 테인트 분석 에이전트**
LLM 에이전트는 퍼징으로 얻은 Source와 Sink 정보를 받아서 디컴파일된 코드를 함수 단위로 읽으면서 입력이 Sink까지 전달되는지 판단한다. 분석 중 모르는 함수가 나오면 해당 함수의 코드를 직접 요청하고, 입력 검증 로직이 있는 경우처럼 실제로는 취약하지 않은 경로는 걸러낸다.

**PoC 생성 에이전트**
두 번째 LLM 에이전트는 퍼징이 Source까지 도달시킨 요청에 테인트 분석에서 얻은 조건을 더해, 취약점을 실제로 일으키는 HTTP 요청을 완성한다.

****
## 실험 결과 및 한계

연구진은 Netgear, D-Link, Tenda, Trendnet 등 7개 제조사의 IoT 펌웨어 14개를 대상으로 실험하였다.

![image-20261204-133037](/assets/posts/%EA%B4%80%EC%8B%AC-%EB%85%BC%EB%AC%B8-%EB%A6%AC%EB%B7%B0-FirmAgent/image-20261204-133037.png)

![image-20261204-133111](/assets/posts/%EA%B4%80%EC%8B%AC-%EB%85%BC%EB%AC%B8-%EB%A6%AC%EB%B7%B0-FirmAgent/image-20261204-133111.png)


| 평가 항목       | 결과                                |
| ----------- | --------------------------------- |
| 분석 대상 펌웨어   | 14개                               |
| 발견한 취약점     | 182개 (커맨드 인젝션 45개, 버퍼 오버플로우 137개) |
| 정밀도         | 91%                               |
| 새롭게 발견한 취약점 | 140개                              |
| 부여된 CVE 번호  | 17개                               |
| 그대로 동작한 PoC | 167개 (91.8%)                      |

기존 도구와 비교하면 정적 분석 도구인 EmTaint보다 18.2배, HermeScan보다 2.6배, 퍼징 도구인 Greenhouse보다 22.8배 많은 취약점을 찾았다. 또한 LLM의 검증 단계를 제거하면 오탐이 18개에서 60개로 늘어나, LLM 에이전트가 정확도에 크게 기여한다는 것을 보여주었다.

### 연구의 한계

FirmAgent는 Greenhouse가 에뮬레이션에 성공한 펌웨어만 분석할 수 있다. 또한 웹 서비스 하나만 실행하기 때문에 여러 프로그램에 걸쳐 발생하는 취약점은 놓칠 수 있다. 또, 오탐 18개가 모두 버퍼 오버플로우였는데 LLM이 버퍼 크기와 입력 길이의 관계를 정확히 판단하지 못했고, 실험도 펌웨어 14개, LLM 1종으로만 진행되어 더 다양한 환경에서 검증할 필요가 있다. 

****
##  느낀 점 및 향후 계획

해당 논문을 리뷰하다보니 취약점을 자동으로 찾기 위해서는 도구를 사용하는 것뿐만 아니라, 분석 대상의 실행 구조를 이해하는 것이 중요하다고 느꼈다. 이번에는 전반적인 흐름위주로 논문이 진행되다보니 각 단계에서 쓰인 도구들의 자세한 로직을 이해하진 못하였다. 그래서 추후에 Greenhouse의 구조 및 기능이 적힌 논문 등을 읽고 FirmAgent의 기반이 되는 Rehosting 방식을 이해해본 후, NDSS 2024의 HermeScan을 읽어 정적 테인트 분석과 비교해보고 싶다. 또, 퍼징으로 Source를 찾고 LLM으로 경로를 분석하는 방식을 IP 카메라나 차량 시스템처럼 외부 입력을 받는 리눅스 기반 기기에도 적용해보고 싶다.

**참고자료**
[https://www.ndss-symposium.org/wp-content/uploads/2026-s1943-paper.pdf](https://www.ndss-symposium.org/wp-content/uploads/2026-s1943-paper.pdf)
[https://github.com/LeeHun9/FirmAgent](https://github.com/LeeHun9/FirmAgent)
[https://www.usenix.org/conference/usenixsecurity23/presentation/tay](https://www.usenix.org/conference/usenixsecurity23/presentation/tay)
https://www.usenix.org/system/files/usenixsecurity23-tay.pdf
[https://www.ndss-symposium.org/wp-content/uploads/2024-346-paper.pdf](https://www.ndss-symposium.org/wp-content/uploads/2024-346-paper.pdf)

































#