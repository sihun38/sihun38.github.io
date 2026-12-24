---
title: "Making ESP8266 Deauther"
date: 2026-12-24 10:59:00 +0900
categories: [블로그/기술문서]
tags: []
---

# 개요
동아리 선배님께 납땜을 배우고 싶어서 뭘 하면 되는지 부탁드렸는데, 선배님께서 해당 ESP보드를 가지고 Deauther Attack이 가능한 기기를 만들어보라고 보드를 주셔서 시작하게 되었다. 그럼 Deauth가 무엇인지, 어떻게 작동되는지 알아보고 직접 구현해보자.
### 개념 공부
들어가기 전에 알아야 할 개념을 먼저 공부해보자. 

OSI 7 Layer
계층 구분이 안 되면 왜 방화벽이나 IP 차단으로 못 막는지 설명하기 힘들기 때문에, 먼저 OSI 7계층이 간단하게 각 계층이 어떤 역할을 하고 L1, L2 스위치가 어떻게 동작하는지 알아보자. 
계층 구조는 다음과 같이 구성 되어 있다. 

![image-20261224-110008](/assets/posts/Making-ESP8266-Deauther/image-20261224-110008.png)

*출처: https://teon.kr/edu/7?page=1*

| 계층  | 계층명                              | 기능                                                                                                                                                   | 프로토콜                              |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 7   | 응용 계층  <br>(Application Layer)   | 사용자와 직접 상호작용하는 소프트웨어를 지원  <br>사용자(응용프로그램)을 OSI 환경에 접속시킴                                                                                              | HTTP, FTP, SMTP, DNS, Telnet, SSH |
| 6   | 표현 계층  <br>(Presentation Layer)  | 데이터 표현과 변환을 담당하여 데이터를 응용 계층으로 전달  <br>응용계층으로부터 받은 Data를 수신측에 맞는 코드/형식으로 변환  <br>혹은 반대의 과정 수행  <br>필요시 암호화 (반대의 경우 복호화)진행                             | JPEG, MPEG, SSL, TLS              |
| 5   | 세션 계층  <br>(Session Layer)       | 통신을 위한 세션 관리, 연결 설정 및 해제, 동기화  <br>송신시: 데이터복구를 위한 동기점(대동기점, 소동기점) 생성  <br>수신시: 동기점 확인                                                                | NetBIOS, RPC, NFS                 |
| 4   | 전송 계층  <br>(Transport Layer)     | 포트번호를 관리하여 수신된 데이터가  <br>어느 응용프로그램에 전송될지 판독, 데이터 전송  <br>전송사용 프로토콜 결정(TCP or UDP)  <br>신뢰성 있는 통신 서비스를 제공하며, 패킷 분할 및 재조립, 오류 검출 및 복구                  | TCP, UDP                          |
| 3   | 네트워크 계층  <br>(Network Layer)     | 패킷을 목적지까지 전달하고,  <br>경로 선택 및 데이터 전송을 위한 논리적 주소 지정  <br>네트워크에서 목적지로 데이터 전송을 위해  <br>IP주소를 이용해 최적의 경로를 찾고(routing),  <br>다음 라우터에 데이터를 넘겨줌 (forwarding) | IP, ICMP, ARP, RARP               |
| 2   | 데이터 링크 계층  <br>(Data Link Layer) | 패킷 데이터를 물리 매체에 실어 보내는 계층<br>프레임을 생성해 데이터가 변조된지를 확인함>> MAC 주소를 추가해 물리 계층으로부터 전송된 데이터의 오류를 검출하고 손실된 프레임을 감지해 재전송                                       | Ethernet, Token Ring, FDDI, HDLC  |
| 1   | 물리 계층  <br>(Physical Layer)      | 실제 장비, 회선과 관련된 특성 규정<br>물리적인 데이터 전송 경로를 제공하며, 전기 신호, 빛 등으로 데이터를 전송                                                                                   | RS-232C, V.35, Ethernet, FDDI     |

OSI 7 Layer에 맞춰서 작동하며 각 계층에 맞춰 L1, L2, L3, L4, L7 스위치로 나뉘어 제작된다.
Deauth의 공격 범위는 L2에서 처리되고 L3~L7까지는 적용이 안되므로, 이번엔 L1, L2만 알아보자.

L1 스위치(허브)는 물리 계층으로 비트를 수신하여 신호를 재생성한 뒤 수신 포트를 제외한 머든 포트를 플러딩 한 후 모든 장비에 데이터를 전부 전달한다. 단순한 분배를 목적으로 하는 중계기에 불과해서 주로 디바이스 연결 확장에 사용하는 네트워크 장비이며, 연결되는 디바이스 수에 따라 데이터 전송 대역이 분리된다. 
PoE(Power of Ethernet)는 네트워크 장비에 전원을 연결하지 않고, UTP 케이블을 연결하여 전력과 데이터를 함께 전송하는 기술이다. PoE 기능을 가진 허브가 PSE(Power Sourcing Equipment) 가 되며, 전원을 공급 받는 장치인 PD(Powered Devices)에게 UTP 케이블로 데이터 및 전력을 함께 전송해 준다. PD로는 AP 등이 있다.

L2 스위치(스위칭 허브)는 MAC 주소를 기반으로 통신을 지원하는 장비로, 이더넷 프레임의 헤더를 읽어 송신지 MAC 주소를 자가 학습을 한 후, 목적지 MAC 주소를 기반으로 대상 포트로만 프레임을 유니캐스트 포워딩을 한다.

![image-20261224-110031](/assets/posts/Making-ESP8266-Deauther/image-20261224-110031.png)

또, VLAN을 사용하여 물리적 스위치 하나를 논리적인 브로드캐스트 도메인 여러 개로 분할하지만, 서로 다른 VLAN 간의 통신은 L2 스위치 단독으론 처리할 수 없다.

**IEEE 802.11 기본 구조, 프레임 구조**
IEEE 802.11 표준이라는 그룹을 구성하여 WLAN용 프로토콜을 정의하였다. IEEE 802.11 아키텍처는 무선 네트워킁 기능을 제공하도록 설계 되었다. 기본적인 구조는 다음과 같다.

![image-20261224-110041](/assets/posts/Making-ESP8266-Deauther/image-20261224-110041.png)

BSS(Basic Service Set)은 AP 1개와 그 AP와 연관된 기기들로 구성 되어 있다.
AP는 단말들을 유선망으로 이어주는 역할을 하며 단말끼리 통신을 할 때에도 AP를 거친다. 하지만 무조건 AP가 있어야 하는건 아니고 무선 클라이언트 간의 상호통신을 할 때에는 AP를 사용하지 않는다. 이때 임시 네트워크는 자발적으로 생성되며 유선 네트워크에 대한 지원은 하지 않는데, 이를 IBSS(애드혹 모드)라고 한다.

![image-20261224-110048](/assets/posts/Making-ESP8266-Deauther/image-20261224-110048.png)

*출처: https://hama18.tistory.com/entry/IEEE80211-%EA%B5%AC%EC%A1%B0-%EC%84%A4%EB%AA%85*

![image-20261224-110054](/assets/posts/Making-ESP8266-Deauther/image-20261224-110054.png)

*출처: https://wikidocs.net/453898*
ESS(Extended Service Set)는 여러 BSS를 연결하고 여러 BSS 셸로 구성되며, 분산 시스템이랑는 백본 시스템을 통해 상호 연결될 수 있다. 여기서 ESS 내의 AP를 연결하는 기기를 DS(Distribution System)라고 한다.

IEEE 802.11의 프레임은 다음과 같이 구성되어 있다.

![image-20261224-110102](/assets/posts/Making-ESP8266-Deauther/image-20261224-110102.png)

모든 802.11 프레임은 Header + 본문 + FCS(CRC 오류 검사)로 이루어져있다.
해당 구조에서 중요하게 볼 부분은 Frame Control, Address1, 2, 3, 4이다. 왜냐하면 Deauth가 가짜 프레임을 보내는데, 해당 부분을 변조하기 때문이다.

Frame Control은 802.11 MAC 프레임 관련 제어 정보를 담고 있으며, bit 단위로 나눠지며 각각의 정보를 담고 있다.

| 비트    | 필드               | 의미                              |
| ----- | ---------------- | ------------------------------- |
| B0–B1 | Protocol Version | 0 (PV0). 802.11ah의 PV1 짧은 헤더는 1 |
| B2–B3 | Type             | 0 관리, 1 제어, 2 데이터, 3 확장         |
| B4–B7 | Subtype          | 비콘(8), 프로브 요청(4), QoS 데이터(8) 등  |
| B8    | To DS            | DS 방향으로 가는 프레임 (STA → AP)       |
| B9    | From DS          | DS에서 오는 프레임 (AP → STA)          |
| B10   | More Fragments   | 단편화                             |
| B11   | Retry            | 재전송 프레임                         |
| B12   | Power Management | 이 교환 후 STA가 도즈로 들어감             |
| B13   | More Data        | AP에 이 STA용 프레임이 더 있음            |
| B14   | Protected Frame  | 본문이 암호화됨                        |
| B15   | +HTC (Order)     | HT Control 필드 존재 (QoS 프레임)      |

Address1은 이 프레임을 받는 무선 호스트나 AP의 MAC 주소를 기록한다.
Address2는 이 프레임을 보내는 무선 호스트나 AP의 MAC 주소를 기록한다.
Address3은 AP가 연결된 라우터 인터페이스의 MAC 주소를 기록한다.
Address4는 AP끼리 프레임을 중계할 때만 사용한다.

****
# 본론
Deauth Attack은 DDos 공격의 일종으로, 무선 엑세스 포인트(Wi-Fi)가 공격 타겟으로, 수신자에게 연결이 끊어졌음을 알리는 패킷을 전송하는 방식으로 작동한다. 
Deauth attack 프레임은 다음과 같이 구성되어 있다.

![image-20261224-110110](/assets/posts/Making-ESP8266-Deauther/image-20261224-110110.png)

![image-20261224-110114](/assets/posts/Making-ESP8266-Deauther/image-20261224-110114.png)

*출처: https://mrncciew.com/2014/10/11/802-11-mgmt-deauth-disassociation-frames/*

정상적인 Deauth 프레임과 구조는 같지만 여기서 핵심은 부분은 SA(Address 2)이다. SA는 클라이언트가 이 값이 자기와 연결된 AP와 같은지 비교하는데, 공격자는 자신의 MAC 주소를 적어서 AP로 위장한 후, 클라이언트가 공격이 아닌 AP의 알림으로 처리하게 한다. PMF가 없으면 이를 검증할 MIC가 없어서 클라이언트는 정상 Deauth 프레임으로 처리한다.

Frame Control의 첫 바이트를 0xC0으로 설정해 이 프레임을 연결 해제로 처리하게 만든다.

![image-20261224-110125](/assets/posts/Making-ESP8266-Deauther/image-20261224-110125.png)


그럼 기존에 Deauth가 발생하는 경우와 차이점은 뭘까?

|항목|정상 Deauth|공격 Deauth|
|---|---|---|
|실제 송신자|AP|공격자|
|보내는 이유|장시간 미사용, AP 재시작 등 실제 사유|연결을 강제로 끊으려고|
|개수|보통 한두 개|짧은 시간에 수십~수백 개 반복|
|순서 번호|AP가 보내던 번호에서 이어짐|흐름이 갑자기 튀거나 안 맞음|
|신호 세기(RSSI)|평소 AP의 세기와 비슷함|공격자 위치에 따라 다르게 잡힘|
|끊긴 뒤|AP도 연결을 해제한 상태|AP는 연결돼 있다고 알고 있어서 상태가 어긋남|
물론 PMF가 꺼져있다는 가정이다.

****

**공격 흐름**
전반적인 흐름은 다음과 같다.

![image-20261224-110135](/assets/posts/Making-ESP8266-Deauther/image-20261224-110135.png)

*출처 https://commons.wikimedia.org/wiki/File:Deauth_attack_sequence_diagram.svg#/media/File:Deauth_attack_sequence_diagram.svg*

먼저 공격자 기기는 무선 랜카드를 모니터 모드로 주변의 모든 무선 패킷을 들을 수 있는 상태로 전환하고, 네트워크 스니핑 등으로 공격 대상의 AP의 MAC 주소(BSSID), 클라이언트(SAT)의 MAC 주소를 수집한다.

이후 공격자는 자신이 AP인 것처럼 속이기 위해 대상 AP의 MAC 주소로 위조한 후, Deauthentication frame을 반복적으로 브로드캐스트하여 공격을 수행한다. 

연결된 디바이스들은 처음에는 재연결을 몇 번 시도하지만, 계속 Deauthentication frame이 들어와서 재연결을 포기하고 연결이 해제된다. 다시 연결을 하려고 해도 Deauthentication frame이 전송되는 동안에는 AP와는 연결되지 않는다.

**왜 가능할까?**
 Deauth 공격은 누구나 송신할 수 있는 무선 환경에서 802.11이 관리 프레임(Beacon, Probe)의 출발지 주소를 검증 없이 믿고 연결을 해제하기 때문에 가능하다. 

![image-20261224-110142](/assets/posts/Making-ESP8266-Deauther/image-20261224-110142.png)

 
 물론 데이터를 암호화하는 키를 만들어 사용하긴 한다. 하지만, 해당 공격은 프레임을 위조하여 공격을 진행하는데 프레임에는 송신자를 확인할 검증값(MIC)이 없기 때문에 위조한 프레임인지 정상 프레임인지 구별할 수 없다.

**Chaining Attack**
하지만 연결을 끊는다고 치명적인 취약점은 아니다. 보통 Deauthentication을 사용할 때는 다른 기술들과 체이닝하여 공격을 진행한다.

- WPA Handshake 캡처: WPA/WPA2-PSK는 연결할 때마다 4-way handshake를 수행한다. 공격자는 Deauth로 연결을 끊어 재연결을 유도하고 이때 Handshake를 수집한다. Handshake에 비밀번호가 직접 들어 있지는 않지만, 추측한 비밀번호가 맞는지 확인할 수 있는 값(논스, MIC)이 들어 있다.

- Password Attack: 수집한 Handshake로 오프라인에서 비밀번호를 추측한다. 후보 비밀번호로 키를 계산해 MIC가 일치하는지 비교하는 방식이다. AP와 통신하지 않으므로 시도 횟수 제한이 없어 브루트포스로 계속 찾을 수 있다.

- Evil Twin AP: 공격자가 정상 AP와 같은 SSID의 가짜 AP를 만들고, Deauth로 정상 AP와의 연결을 방해해 사용자가 가짜 AP에 접속하도록 유도한다. 접속하면 가짜 로그인 페이지로 비밀번호를 입력하게 하거나 트래픽을 엿볼 수 있다.

**막는 방법**

그럼 아까 802.11에서 관리 프레임에는 송신자를 확인하는 검증값이 없어서 공격이 가능한거면 검증값을 따로 만들거지 그 관리 프레임도 같이 암호화하면 되지 않을까?

- PMF(Protected Management Frames):  데이터를 암호화할 때 만들어진 키를 관리 프레임에도 쓰게 추가하는 기능이다. 유니캐스트는 기존 키 체계(PTK 등)로 암호화·무결성 검사(CCMP/GCMP)를 하고, 브로드캐스트는 IGTK(Integrity Group Temporal Key)로 무결성 태그(MIC)를 부착(BIP)하여 검증한다. WPA3와 Wi-Fi 6 이후 인증, 6 HGz 동작에서는 PMF가 사용된다. 하지만 연결 전 단계의 비콘·프로브·인증/결합 요청 프레임은 키가 없으므로 기본적으로 보호되진 않는다.

그래서 PMF가 적용되어 있지 않는 WEP, WPA, WPA2까지만 일반적으로 가능하고 이후 버전에선 실패할 가능성이 높다. 

## 구현
납땜하기
ESP8266 쪽


# 마무리 및 추가로 궁금한 점
납땜 끝나면 마저 진행

### 참고자료
**개념 부분**
https://teon.kr/edu/7?page=1
https://bettery.tistory.com/entry/L1-L2-L3-L4-L7-%EB%84%A4%ED%8A%B8%EC%9B%8C%ED%81%AC-%EC%8A%A4%EC%9C%84%EC%B9%98-%EC%99%84%EB%B2%BD-%EB%B9%84%EA%B5%90-%EB%8F%99%EC%9E%91-%EC%9B%90%EB%A6%AC%EB%B6%80%ED%84%B0-%EC%8B%A4%EB%AC%B4-%EC%95%84%ED%82%A4%ED%85%8D%EC%B2%98%EA%B9%8C%EC%A7%80
https://mundol-colynn.tistory.com/167
https://hama18.tistory.com/entry/IEEE80211-%EA%B5%AC%EC%A1%B0-%EC%84%A4%EB%AA%85
https://wikidocs.net/453898
출처가 안 적힌 사진은 학교 내의 컴퓨터 네트워크 강의 자료입니다

**Deauth 부분**
https://en.wikipedia.org/wiki/Wi-Fi_deauthentication_attack
https://docs.spacehuhn.com/deauther/
https://github.com/spacehuhntech/hackheld
https://docs.spacehuhn.com/blog/wifi-deauthentication-frame/
https://mrncciew.com/2014/10/11/802-11-mgmt-deauth-disassociation-frames/
https://dundole.tistory.com/12
https://www.techtarget.com/news/Wireless-security-Differences-between-WEP-WPA-WPA2-WPA3/857394/