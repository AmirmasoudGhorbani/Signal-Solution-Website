/* Menu, call bar and quote form. The page reads fine without any of this. */
(function () {
  document.documentElement.classList.add("js");

  /* Menu: close after choosing a link, on Escape, or on a tap outside */
  const menu = document.getElementById("menu");
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary").focus();
  });

  /* Call bar: out of the way while the hero buttons or the form are in view */
  const bar = document.getElementById("call-bar");
  const inView = new Set();
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) =>
      entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target)
    );
    bar.classList.toggle("is-away", inView.size > 0);
  });
  watcher.observe(document.getElementById("hero-actions"));
  watcher.observe(document.querySelector(".form-area"));

  /* Quote form */
  const SUBJECT = "New quote request — TV Signal Solutions";
  const form = document.getElementById("quote-form");
  const done = document.getElementById("form-done");
  const error = document.getElementById("form-error");
  const submit = form.querySelector("[type=submit]");
  const submitLabel = submit.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const field = new FormData(form);
    const data = {
      Name: field.get("name"),
      Phone: field.get("phone"),
      Email: field.get("email"),
      Service: field.get("service"),
      Message: field.get("message"),
      Source: "Website quote form",
    };
    error.hidden = true;
    submit.disabled = true;
    submit.textContent = "Sending…";
    const sent = await window.submitLead(data, SUBJECT);
    submit.disabled = false;
    submit.textContent = submitLabel;

    if (sent) {
      form.hidden = true;
      done.hidden = false;
      done.focus();
      return;
    }
    const mail = document.createElement("a");
    mail.href = window.leadMailto(data, SUBJECT);
    mail.textContent = "email your details";
    error.replaceChildren(
      `Your request didn't send. Call ${window.TVS_CONTACT.phone} or `,
      mail,
      " instead."
    );
    error.hidden = false;
  });
  document.getElementById("form-reset").addEventListener("click", () => {
    form.reset();
    done.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
