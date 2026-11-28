// Top-level router between the 5-track Hub index and each instrument view.

(() => {
  const TRACKS = {
    finance: { id: "view-finance", mod: () => window.Burnline, label: "01 / finance" },
    biomedical: { id: "view-biomedical", mod: () => window.Vagal, label: "02 / biomedical" },
    heat: { id: "view-heat", mod: () => window.Albedo, label: "03 / sustainability" },
    circadian: { id: "view-circadian", mod: () => window.Dayarc, label: "04 / lifestyle" },
    quantum: { id: "view-quantum", mod: () => window.Phasecut, label: "05 / quantum" },
  };

  let current = "hub";

  function openView(name) {
    if (current !== "hub" && TRACKS[current]) {
      TRACKS[current].mod().onClose?.();
    }
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));

    if (name === "hub" || !TRACKS[name]) {
      current = "hub";
      document.getElementById("view-hub").classList.add("active");
      document.getElementById("mast-crumb").textContent = "index / five tracks";
      window.Previews.setActive(true);
    } else {
      current = name;
      window.Previews.setActive(false);
      document.getElementById(TRACKS[name].id).classList.add("active");
      document.getElementById("mast-crumb").textContent = TRACKS[name].label;
      TRACKS[name].mod().onOpen?.();
    }

    document.querySelectorAll(".nav-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.track === current);
    });
  }

  function boot() {
    window.Previews.start();
    window.Burnline.init();
    window.Vagal.init();
    window.Albedo.init();
    window.Dayarc.init();
    window.Phasecut.init();

    document.querySelectorAll("[data-open]").forEach((card) => {
      card.addEventListener("click", () => openView(card.dataset.open));
    });

    document.querySelectorAll(".nav-pill").forEach((pill) => {
      pill.addEventListener("click", () => openView(pill.dataset.track));
    });

    document.getElementById("go-hub").addEventListener("click", () => openView("hub"));
    document.getElementById("hub-btn").addEventListener("click", () => openView("hub"));

    const audioBtn = document.getElementById("audio-btn");
    audioBtn.addEventListener("click", () => {
      const next = !window.Sfx.isEnabled();
      window.Sfx.setEnabled(next);
      audioBtn.setAttribute("aria-pressed", String(next));
      audioBtn.textContent = next ? "audio: on" : "audio: off";
    });

    window.addEventListener("keydown", (ev) => {
      if (ev.target.tagName === "INPUT") return;
      if (ev.key === "Escape") openView("hub");
      if (ev.key === "1") openView("finance");
      if (ev.key === "2") openView("biomedical");
      if (ev.key === "3") openView("heat");
      if (ev.key === "4") openView("circadian");
      if (ev.key === "5") openView("quantum");
      if (ev.key.toLowerCase() === "b" && current === "biomedical") {
        document.getElementById("bio-tap").click();
      }
      if (current === "quantum") {
        if (ev.code === "Space") { ev.preventDefault(); document.getElementById("q-run").click(); }
        if (ev.key.toLowerCase() === "f") document.getElementById("q-fault").click();
      }
    });
  }

  boot();
})();
