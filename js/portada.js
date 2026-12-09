/* ===== Habit Flow · portada: la tarjeta de muestra que se voltea ===== */
function iniciarTarjetaDemo() {
  const tarjeta = document.getElementById("tarjeta-demo");
  const pista = document.getElementById("pista-demo");
  if (!tarjeta) return;

  tarjeta.addEventListener("click", () => {
    const volteada = tarjeta.getAttribute("aria-pressed") === "true";
    tarjeta.setAttribute("aria-pressed", String(!volteada));
    pista.textContent = volteada
      ? "Toca la tarjeta para ver la respuesta"
      : "Así se estudia en Habit Flow. Tócala otra vez para volver.";
  });
}
