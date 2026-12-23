/** People paste logs, so hide anything that looks like a credential or a person before it goes anywhere. */
export function redact(s: string) {
  return s
    .replace(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/g, "[hidden]")
    // A login inside a URL, before the email rule can take half of it.
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]*:[^\s/]*@/gi, "$1[hidden]@")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .replace(/\b((?:set-)?cookie["']?\s*:\s*)[^\r\n]+/gi, "$1[hidden]")
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, "$1 [hidden]")
    .replace(/((?:secret(?:_?access)?(?:_?key)?|token|api_?-?key|private_?key|passw(?:or)?d|pwd|code|code_verifier|assertion|signature)["']?\s*[=:]\s*["']?)(?!\[)[^\s"'&,}]{6,}/gi, "$1[hidden]")
    // JWTs and the fixed prefixes that providers give their keys.
    .replace(/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g, "[hidden]")
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, "[hidden]")
    .replace(/\b(?:xox[a-z]|xapp|gh[pousr]|github_pat|glpat|[sr]k_(?:live|test)|whsec|lin_(?:api|oauth)|GOCSPX|ya29)[-_.][\w.-]{6,}/g, "[hidden]")
    .replace(/\b(?=[\w.~+/-]*\d)(?=[\w.~+/-]*[A-Za-z])[\w~+-]{28,}(?:\.[\w~+-]+)*/g, "[hidden]")
    .replace(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, "[ip]")
    .replace(/(?<![\w+])\+\d[\d ()-]{8,16}\d\b/g, "[phone]");
}
