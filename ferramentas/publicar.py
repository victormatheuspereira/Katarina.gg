"""Publica os lançamentos que faltam no GitHub.

python3 ferramentas/publicar.py --plano            versões que precisam de instalador (JSON)
python3 ferramentas/publicar.py --leves            publica as que só têm atualização
python3 ferramentas/publicar.py --adiantar         publica já a mais nova só com a atualização; os instaladores entram depois
python3 ferramentas/publicar.py VERSAO PASTA       publica uma versão com os instaladores da pasta
Um lançamento que já tem texto e todos os arquivos não é alterado.
"""
import glob, json, os, shutil, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ["GITHUB_REPOSITORY"]
SHA = os.environ["GITHUB_SHA"]
VERSOES = json.load(open(os.path.join(RAIZ, "notas/versoes.json"), encoding="utf-8"))
NOVA = max(VERSOES, key=lambda x: [int(n) for n in x["versao"].split(".")])["versao"]


def gh(*args):
    return subprocess.run(["gh", *args, "--repo", REPO], check=True, stdout=subprocess.PIPE, text=True).stdout


def atuais():
    return {x["tagName"] for x in json.loads(gh("release", "list", "--limit", "200", "--json", "tagName"))}


def titulo(x):
    return x.get("nome", "LOL Coach") + " " + x["versao"]


def esperados(x):
    n = x.get("nome", "LOL Coach").replace(" ", "-") + "-" + x["versao"]
    nomes = [f"{n}-{p}.{x['instalador']}" for p in ("Apple-Silicon", "Intel")] if x.get("instalador") else []
    nomes += [n + "-Windows.exe"] if x.get("windows") else []
    return nomes + ([os.path.basename(x["atualizacao"])] if x.get("atualizacao") else []) + ([x["nomeAntigo"]] if x.get("nomeAntigo") else [])


def pronto(x, tags):
    if "v" + x["versao"] not in tags:
        return False
    r = json.loads(gh("release", "view", "v" + x["versao"], "--json", "assets,body"))
    return bool(r["body"].strip()) and set(esperados(x)) <= {a["name"] for a in r["assets"]}


AVISO = "> **Os instaladores desta versão ainda estão sendo montados** e entram aqui em alguns minutos. O arquivo de atualização já está disponível.\n\n"


def publicar(x, pasta, tags, parcial=False):
    v, tag = x["versao"], "v" + x["versao"]
    arquivos = sorted(glob.glob(os.path.join(pasta, "*"))) if pasta else []
    if x.get("atualizacao"):
        arquivos.append(os.path.join(RAIZ, x["atualizacao"]))
    if x.get("nomeAntigo"):  # as versões até a 0.4.1 procuram a atualização por este nome
        arquivos.append(shutil.copy(os.path.join(RAIZ, x["atualizacao"]), os.path.join(tempfile.mkdtemp(), x["nomeAntigo"])))
    falta = set(esperados(x)) - {os.path.basename(a) for a in arquivos}
    if falta and not parcial:
        sys.exit("faltam arquivos: " + ", ".join(sorted(falta)))
    texto = open(os.path.join(RAIZ, "notas", v + ".md"), encoding="utf-8").read()
    texto = texto.replace("{IMAGENS}", f"https://raw.githubusercontent.com/{REPO}/{SHA}/docs")
    with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as f:
        f.write((AVISO if parcial else "") + texto)
    comum = ["--title", titulo(x), "--notes-file", f.name]
    if tag in tags:
        gh("release", "upload", tag, *arquivos, "--clobber")
        gh("release", "edit", tag, *comum, "--prerelease=false", *(["--latest"] if v == NOVA else []))
    else:
        gh("release", "create", tag, *arquivos, "--target", x.get("commit") or SHA, *comum, "--latest=" + ("true" if v == NOVA else "false"))
    print("publicada:", tag)


tags = atuais()
if sys.argv[1] == "--plano":
    print(json.dumps([x["versao"] for x in VERSOES if x.get("instalador") and not pronto(x, tags)]))
elif sys.argv[1] == "--leves":
    nomes = {r["tagName"]: r["name"] for r in json.loads(gh("release", "list", "--limit", "200", "--json", "tagName,name"))}
    for x in VERSOES:
        if nomes.get("v" + x["versao"], titulo(x)) != titulo(x):
            gh("release", "edit", "v" + x["versao"], "--title", titulo(x))
            print("título corrigido:", titulo(x))
    for x in VERSOES:
        if not x.get("instalador") and not pronto(x, tags):
            publicar(x, None, tags)
elif sys.argv[1] == "--adiantar":
    x = next(x for x in VERSOES if x["versao"] == NOVA)
    if x.get("atualizacao") and "v" + NOVA not in tags:
        publicar(x, None, tags, parcial=True)
else:
    publicar(next(x for x in VERSOES if x["versao"] == sys.argv[1]), sys.argv[2], tags)
