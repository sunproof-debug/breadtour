// 원도심 빵지순례 – 카카오·네이버 로그인 서버 주소 (선택)
//
// 로그인하면 경험치·레벨·옷·이름이 카카오/네이버 계정에 저장되고, 다음에 같은 계정으로 로그인하면 다른 기기에서도 이어집니다.
// 1) tools/login-server (Cloudflare Workers)를 올리고   2) 그 주소를 아래 따옴표 안에 넣은 뒤   3) 사이트에 같이 올리세요.
//    예: window.BREAD_LOGIN = { server: 'https://bread-login.내계정.workers.dev' };
// 비워 두면 시작 화면의 로그인 버튼이 흐리게 보이고, 기록은 지금처럼 이 브라우저에만 저장돼요.
//
// ⚠️ 이 파일에는 서버 주소만 넣으세요. 카카오·네이버의 client secret 같은 비밀 값은 절대 넣지 마세요(누구나 볼 수 있어요).
//    비밀 값은 로그인 서버에만 둡니다(README의 '☁️ 카카오·네이버 로그인 서버').
window.BREAD_LOGIN = { server: 'https://bread-login.sunproof.workers.dev' };

// 🔒 사이트가 http:// 로 열리면 https:// 로 넘겨요 (btour.kr · www.btour.kr 에서만 · 주소 뒤의 ?… 와 #… 는 그대로 가져가요).
//    로그인 서버는 https 주소만 받아서, http 로 열린 채로는 카카오 로그인과 가게 관리(사장님) 로그인이 되지 않아요.
//    내 PC에서 localhost 로 열었을 때나 다른 주소에 올렸을 때는 아무 일도 하지 않아요.
(function () {
  try {
    if (location.protocol === 'http:' && /^(www\.)?btour\.kr$/i.test(location.hostname)) location.replace('https://' + location.host + location.pathname + location.search + location.hash);
  } catch (e) {}
})();
