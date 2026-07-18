async function login() {
  const phone = document.getElementById("phone").value;
  const password = document.getElementById("password").value;

  if (!phone || !password) {
    alert("اكتب البيانات");
    return;
  }

  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({ phone, password })
  });

  const data = await res.json();

  if (data.token) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("phone", data.phone);
    localStorage.setItem("name", data.name);

    window.location = "dashboard.html";
  } else {
    alert(data);
  }
}