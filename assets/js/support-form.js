/* 応援・協賛・お問い合わせフォーム(応募フォームの縮小版・共用)
   support.html: data-kind-select="1" 種別ラジオあり
   contact.html: data-kind 固定(お問い合わせ) */
(function(){
  "use strict";

  var ENDPOINT = "/api/support";
  var form = document.getElementById("support-form") || document.getElementById("contact-form");
  if(!form) return;
  var hasKind = form.dataset.kindSelect === "1";
  var fixedKind = form.dataset.kind || "";

  /* 種別に応じた項目の出し分け(support.htmlのみ) */
  function currentKind(){
    if(!hasKind) return fixedKind;
    var el = form.querySelector('input[name="kind"]:checked');
    return el ? el.value : "";
  }
  function syncKind(){
    if(!hasKind) return;
    var k = currentKind();
    var isSupport = k === "応援(運営・展示づくり)";
    var isMoney = k === "協賛" || k === "寄付";
    var f;
    (f = document.getElementById("fld-dates")) && (f.hidden = !isSupport);
    (f = document.getElementById("fld-canhelp")) && (f.hidden = !isSupport);
    (f = document.getElementById("fld-org")) && (f.hidden = !isMoney);
    (f = document.getElementById("fld-amount")) && (f.hidden = !isMoney);
  }
  form.addEventListener("change", function(e){
    syncKind();
    var fld = e.target.closest(".field");
    if(fld && fld.classList.contains("invalid")) validateField(fld);
  });

  function setInvalid(fld, bad){
    fld.classList.toggle("invalid", !!bad);
    return !bad;
  }
  function validateField(fld){
    switch(fld.id){
      case "fld-kind": return setInvalid(fld, !currentKind());
      case "fld-name": return setInvalid(fld, !document.getElementById("name").value.trim());
      case "fld-email": {
        var v = document.getElementById("email").value.trim();
        return setInvalid(fld, !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      }
      case "fld-body": {
        // contact.html では本文必須(data-body-required)
        if(form.dataset.bodyRequired === "1")
          return setInvalid(fld, !document.getElementById("body").value.trim());
        return true;
      }
      default: return true;
    }
  }
  function validateAll(){
    var ok = true, first = null;
    form.querySelectorAll(".field[id]").forEach(function(fld){
      if(fld.hidden) return;
      if(!validateField(fld)){ ok = false; if(!first) first = fld; }
    });
    return { ok: ok, first: first };
  }

  var alertBox = document.getElementById("form-alert");
  function showAlert(msg){
    alertBox.textContent = msg || "";
    alertBox.classList.toggle("show", !!msg);
  }

  var btn = document.getElementById("submit-btn");
  form.addEventListener("submit", function(e){
    e.preventDefault();
    showAlert("");
    var r = validateAll();
    if(!r.ok){
      showAlert("入力の確認をお願いします。未入力・未選択の項目に印を付けました。");
      r.first.scrollIntoView({ block: "center" });
      var focusable = r.first.querySelector("input,textarea,select");
      if(focusable) focusable.focus({ preventScroll: true });
      return;
    }
    var fd = new FormData();
    fd.append("kind", currentKind());
    ["name","org","email","phone","available_dates","amount","body"].forEach(function(n){
      var el = document.getElementById(n);
      fd.append(n, el ? el.value.trim() : "");
    });
    var ch = form.querySelector('input[name="can_help"]:checked');
    fd.append("can_help", ch ? ch.value : "");
    var ts = form.querySelector('[name="cf-turnstile-response"]');
    if(ts) fd.append("cf-turnstile-response", ts.value);

    btn.disabled = true;
    btn.innerHTML = "送信しています…";
    fetch(ENDPOINT, { method: "POST", body: fd })
      .then(function(res){
        if(!res.ok) throw new Error("send-failed");
        return res.json();
      })
      .then(function(j){
        form.querySelectorAll(".form-sec, .submit-row").forEach(function(el){ el.style.display = "none"; });
        var panel = document.getElementById("done-panel");
        var receipt = document.getElementById("receipt");
        function row(dt, dd, bold){
          var div = document.createElement("div");
          var t = document.createElement("dt"); t.textContent = dt;
          var d = document.createElement("dd");
          if(bold){ var bEl = document.createElement("b"); bEl.textContent = dd; d.appendChild(bEl); }
          else d.textContent = dd;
          div.appendChild(t); div.appendChild(d);
          receipt.appendChild(div);
        }
        row("受付番号", j && j.receipt_no ? j.receipt_no : "メールでお知らせします", true);
        row("種類", currentKind());
        row("お名前", document.getElementById("name").value.trim());
        panel.classList.add("show");
        panel.scrollIntoView({ block: "start" });
        panel.focus();
      })
      .catch(function(){
        btn.disabled = false;
        btn.innerHTML = 'この内容で送信する <span class="arrow">→</span>';
        showAlert("送信できませんでした。通信の状態をご確認のうえ、もう一度お試しください。何度も続く場合は、お手数ですが事務局(0567-55-8253)までご連絡ください。");
      });
  });

  syncKind();
})();
