/** People paste logs, so hide anything that looks like a credential or a person before it goes anywhere. */
export function redact(s: string) {
  return s
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, "$1 [hidden]")
    .replace(/((?:client_?secret|access_?token|refresh_?token|id_?token|api_?key|password|code|code_verifier|assertion)["']?\s*[=:]\s*["']?)(?!\[)[^\s"'&,}]{6,}/gi, "$1[hidden]")
    .replace(/\b(?=[\w.~+/-]*\d)(?=[\w.~+/-]*[A-Za-z])[\w~+-]{28,}(?:\.[\w~+-]+)*/g, "[hidden]");
}
