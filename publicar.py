"""Publica a landing page com um comando.

Fluxo: wireframe/  ->  dist/  ->  ../LP OFICIAL - deploy/dist/  ->  Stay Deploy  ->  confere o site no ar.

Uso (na pasta LP OFICIAL):
    python publicar.py              prepara, mostra o resumo e pergunta antes de publicar
    python publicar.py --sim        prepara e publica sem perguntar
    python publicar.py --so-preparar   só monta o dist/ e a pasta de deploy, sem publicar

Ou dê dois cliques em "Publicar site.cmd".

O que ele faz:
 1. Guarda uma cópia do dist/ atual em _arquivo/backups-dist/ (mantém as 5 mais recentes).
 2. Monta o dist/ a partir do wireframe/: index.html com os ajustes do site real (endereço oficial,
    favicon, links do briefing na mesma aba), CSS, JS e só as imagens que a página usa.
    O briefing (dist/briefing/) é preservado, porque ele só existe no dist/.
 3. Confere se nenhum arquivo citado na página está faltando e avisa se o site ficar grande demais.
 4. Espelha o dist/ na pasta "LP OFICIAL - deploy" (a ferramenta do Stay envia a pasta inteira de onde
    roda, e a LP OFICIAL passa do limite por causa da pasta RECURSOS).
 5. Publica com npx.cmd @staysdev/setup deploy e confere se o CSS no ar é o mesmo que foi enviado.
"""
import argparse
import datetime
import hashlib
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "wireframe"
DIST = RAIZ / "dist"
DEPLOY = RAIZ.parent / "LP OFICIAL - deploy"
BACKUPS = RAIZ / "_arquivo" / "backups-dist"
SITE = "https://www.levialmeida.com.br"
SUBDOMINIO = "levialmeida"
LIMITE_AVISO_MB = 5
BACKUPS_MANTIDOS = 5

ASSETS = ["tokens.css", "bundle.css", "bundle.js", "favicon.svg", "favicon-48.png", "apple-touch-icon.png", "og-image.jpg", "marca.svg"]

FAVICON = ("<link rel=\"icon\" href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
           "%3Crect width='64' height='64' rx='16' fill='%23071C36'/%3E%3Cpath d='M18 44V20h6v19h12v5z' fill='%23069BDA'/%3E"
           "%3Ccircle cx='44' cy='40' r='4' fill='%23DDF4FC'/%3E%3C/svg%3E\">")


def passo(msg):
    print(f"\n==> {msg}", flush=True)


def falhar(msg):
    print(f"\nERRO: {msg}\nNada foi publicado.", flush=True)
    sys.exit(1)


def ajustar_index(html):
    """Transforma o index do wireframe no index do site real."""
    html = html.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
    extras = []
    if 'property="og:url"' not in html:
        extras.append(f'<meta property="og:url" content="{SITE}/">')
    if 'rel="canonical"' not in html:
        extras.append(f'<link rel="canonical" href="{SITE}/">')
    if 'rel="icon"' not in html:
        extras.append(FAVICON)
    if extras:
        ancora = '<meta property="og:type" content="website">'
        if ancora not in html:
            falhar('não achei <meta property="og:type"> no wireframe/index.html para inserir o endereço oficial.')
        html = html.replace(ancora, ancora + "\n" + "\n".join(extras), 1)
    # briefing: no site real é a mesma origem, abre na mesma aba
    html = re.sub(r'href="https://www\.levialmeida\.com\.br/briefing/"(\s+target="_blank")?(\s+rel="noopener")?',
                  'href="/briefing/"', html)
    return html


def imagens_usadas(*textos):
    achadas = set()
    for t in textos:
        achadas.update(re.findall(r'assets/img/([^"\'\)\s?#]+)', t))
    return sorted(achadas)


def tamanho(pasta):
    return sum(f.stat().st_size for f in pasta.rglob("*") if f.is_file())


def fazer_backup():
    if not DIST.exists():
        return None
    BACKUPS.mkdir(parents=True, exist_ok=True)
    destino = BACKUPS / datetime.datetime.now().strftime("%Y-%m-%d_%H%M%S")
    shutil.copytree(DIST, destino)
    antigos = sorted(p for p in BACKUPS.iterdir() if p.is_dir())
    for velho in antigos[:-BACKUPS_MANTIDOS]:
        shutil.rmtree(velho)
    return destino


def montar_dist():
    for nome in ["index.html"] + [f"assets/{a}" for a in ASSETS]:
        if not (ORIGEM / nome).is_file():
            falhar(f"wireframe/{nome} não existe.")
    briefing = DIST / "briefing" / "index.html"
    if not briefing.is_file():
        falhar("dist/briefing/index.html não existe (o briefing só vive no dist/).")

    html = ajustar_index((ORIGEM / "index.html").read_text(encoding="utf-8"))
    css = (ORIGEM / "assets" / "bundle.css").read_text(encoding="utf-8")
    imgs = imagens_usadas(html, css)
    faltando = [i for i in imgs if not (ORIGEM / "assets" / "img" / i).is_file()]
    if faltando:
        falhar("imagens citadas na página que não existem em wireframe/assets/img: " + ", ".join(faltando))

    # monta numa pasta temporária e só troca no fim, para nunca deixar o dist/ pela metade
    tmp = RAIZ / "_dist_novo"
    if tmp.exists():
        shutil.rmtree(tmp)
    (tmp / "assets" / "img").mkdir(parents=True)
    shutil.copytree(DIST / "briefing", tmp / "briefing")
    (tmp / "index.html").write_text(html, encoding="utf-8", newline="\n")
    for a in ASSETS:
        shutil.copy2(ORIGEM / "assets" / a, tmp / "assets" / a)
    for i in imgs:
        shutil.copy2(ORIGEM / "assets" / "img" / i, tmp / "assets" / "img" / i)

    shutil.rmtree(DIST)
    tmp.rename(DIST)
    return imgs


def espelhar_deploy():
    if not (DEPLOY / ".staycloud").is_dir():
        falhar(f'a pasta "{DEPLOY.name}" não tem a conexão .staycloud. Veja o COMO PUBLICAR.md.')
    alvo = DEPLOY / "dist"
    if alvo.exists():
        shutil.rmtree(alvo)
    shutil.copytree(DIST, alvo)


def publicar():
    npx = shutil.which("npx.cmd") or shutil.which("npx")
    if not npx:
        falhar("npx.cmd não encontrado. O Node.js está instalado?")
    r = subprocess.run([npx, "@staysdev/setup", "deploy", "--subdomain", SUBDOMINIO, "--output-dir", "dist"],
                       cwd=DEPLOY, capture_output=True, text=True, encoding="utf-8", errors="replace")
    linhas = (r.stdout + r.stderr).strip().splitlines()
    for linha in [l for l in linhas if l.startswith(("[DEPLOY]", "Deploy", "URL", "Enviando", "Projeto"))][-8:]:
        print("   " + linha)
    if r.returncode != 0:
        falhar("o Stay recusou o deploy (mensagem acima).")


def conferir_no_ar():
    """Compara com o que está no ar: a página, o CSS e o JS (qualquer um deles pode ter mudado)."""
    arquivos = {"/": DIST / "index.html", "/assets/bundle.css": DIST / "assets" / "bundle.css",
                "/assets/bundle.js": DIST / "assets" / "bundle.js"}
    pendentes = {c: hashlib.sha256(p.read_bytes()).hexdigest() for c, p in arquivos.items()}
    for tentativa in range(8):
        for caminho, local in list(pendentes.items()):
            url = f"{SITE}{caminho}?v={int(time.time())}"
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "publicar-lp", "Cache-Control": "no-cache"})
                if hashlib.sha256(urllib.request.urlopen(req, timeout=15).read()).hexdigest() == local:
                    del pendentes[caminho]
            except OSError:
                pass
        if not pendentes:
            return True
        time.sleep(5)
    return False


def main():
    ap = argparse.ArgumentParser(description="Publica a landing page (wireframe -> dist -> Stay Deploy).")
    ap.add_argument("--sim", action="store_true", help="publica sem perguntar")
    ap.add_argument("--so-preparar", action="store_true", help="só monta o dist/ e a pasta de deploy")
    args = ap.parse_args()

    passo("Guardando o dist/ atual")
    b = fazer_backup()
    print(f"   cópia em {b.relative_to(RAIZ)}" if b else "   não havia dist/ para guardar")

    passo("Montando o dist/ a partir do wireframe/")
    imgs = montar_dist()
    mb = tamanho(DIST) / 1e6
    print(f"   index.html, {', '.join(ASSETS)}, {len(imgs)} imagens, briefing preservado ({mb:.2f} MB)")
    if mb > LIMITE_AVISO_MB:
        print(f"   ATENÇÃO: o site passou de {LIMITE_AVISO_MB} MB; confira se não entrou imagem pesada.")

    passo(f'Copiando para "{DEPLOY.name}"')
    espelhar_deploy()
    print("   pronto")

    if args.so_preparar:
        print("\nPreparado. Nada foi publicado (--so-preparar).")
        return

    if not args.sim:
        resp = input(f"\nPublicar agora em {SITE}? (s/n) ").strip().lower()
        if resp not in ("s", "sim", "y", "yes"):
            print("Cancelado. O dist/ e a pasta de deploy ficaram prontos; nada foi publicado.")
            return

    passo("Publicando no Stay Deploy")
    publicar()

    passo("Conferindo o site no ar")
    if conferir_no_ar():
        print(f"   OK: {SITE} já está com a versão nova.")
    else:
        print("   O deploy terminou, mas o site ainda não respondeu com a versão nova. Abra o site em alguns minutos.")


if __name__ == "__main__":
    main()
