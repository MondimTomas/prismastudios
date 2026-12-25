import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { businessLines } from "../workspaceData";
import GlobalCreateMenu from "./GlobalCreateMenu";
import "./workspaceMobile.css";

const base = "/tomasmondim/admin";

function navClass({ isActive }) {
  return [
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
    isActive
      ? "bg-white/[0.08] text-white"
      : "text-white/50 hover:text-white hover:bg-white/[0.04]",
  ].join(" ");
}


const mobilePrimary = [
  { path: "", label: "Visão Geral", short: "Início", icon: "home" },
  { path: "/trabalhos", label: "Trabalhos", icon: "briefcase" },
  { path: "/calendario", label: "Calendário", short: "Agenda", icon: "calendar" },
  { path: "/financeiro", label: "Financeiro", short: "Finanças", icon: "wallet" },
];

const mobileGroups = [
  { label: "Operação", items: [
    mobilePrimary[0], mobilePrimary[1], mobilePrimary[2],
    { path: "/tarefas", label: "Tarefas", icon: "checklist" },
  ] },
  { label: "Ramos do negócio", items: businessLines.map(line => ({
    path: "/ramo/" + line.id, label: line.name, icon: line.id,
    extraPath: line.id === "futebol" ? "/futebol/equipas" : undefined,
  })) },
  { label: "Gestão", items: [
    { path: "/clientes", label: "Clientes", icon: "users" },
    { path: "/equipa", label: "Equipa", icon: "team" },
    mobilePrimary[3],
    { path: "/performance", label: "Performance", icon: "chart" },
  ] },
  { label: "Aprendizagem e processos", items: [
    { path: "/conhecimento", label: "Conhecimento", icon: "book" },
    { path: "/playbook", label: "Playbook", icon: "clipboard" },
  ] },
];

function mobileActive(pathname, item) {
  const match = (path) => pathname === base + path || (path !== "" && pathname.startsWith(base + path + "/"));
  return match(item.path) || (!!item.extraPath && match(item.extraPath));
}

// Small, consistent navigation icons; labels always remain visible.
function MobileIcon({ name }) {
  const paths = {
    home: "M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z",
    briefcase: "M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 7h18v13H3zM3 12c5 3 13 3 18 0M12 12v3",
    calendar: "M7 3v4m10-4v4M3 6h18v15H3zM3 11h18M7 15h3m4 0h3m-10 3h3",
    wallet: "M20 8V5H5a2 2 0 0 0-2 2v13h18V8H5a2 2 0 0 1 0-4m16 8h-6v4h6",
    menu: "M4 6h16M4 12h16M4 18h16",
    checklist: "m3 6 2 2 4-4M12 6h9M3 12l2 2 4-4m3 2h9M3 18l2 2 4-4m3 2h9",
    futebol: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5 5 4-2 6H9l-2-6 5-4zM12 2v5M2.5 8l4.5 3M5 19l4-2m10 2-4-2m6.5-9L17 11",
    conteudo: "M3 5h13v14H3zM16 10l5-3v10l-5-3",
    "redes-sociais": "M7 2h10v20H7zM11 18h2M10 5h4",
    eventos: "m4 20 4-13 9 9-13 4zM12 4l1-2m5 5 3-1m-2 7 3 1M9 10l5 5m2-11 2 2",
    users: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2z",
    team: "M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-7 11v-3a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v3m0-16a3 3 0 0 1 0 6m2 2a5 5 0 0 1 3 5v3",
    chart: "M3 3v18h18M7 16l5-5 4 3 5-7m-5 0h5v5",
    book: "M12 5C9 3 6 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zm0 0v15",
    clipboard: "M9 4H5v18h14V4h-4M9 2h6v5H9zM8 12h8m-8 4h8",
    close: "m6 6 12 12M18 6 6 18",
    logout: "M10 4H4v16h6m4-12 4 4-4 4m-6-4h13",
  };
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] || paths.menu} /></svg>;
}

function MobileNavigation({ onLogout }) {
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const menuRef = useRef(null);
  const moreActive = !mobilePrimary.some(item => mobileActive(pathname, item));

  function closeMenu() {
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpen(false);
  }

  function showMenu() {
    if (!dialogRef.current || dialogRef.current.open) return;
    dialogRef.current.showModal();
    setOpen(true);
    closeRef.current?.focus();
  }

  useEffect(() => {
    closeMenu();
  }, [pathname, search]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onResize = () => { if (media.matches) closeMenu(); };
    media.addEventListener("change", onResize);
    return () => media.removeEventListener("change", onResize);
  }, []);

  useEffect(() => {
    if (!open) return;
    const body = document.body;
    const html = document.documentElement;
    const bodyOverflow = body.style.overflowY;
    const htmlOverflow = html.style.overflowY;
    body.style.overflowY = "hidden";
    html.style.overflowY = "hidden";
    return () => {
      body.style.overflowY = bodyOverflow;
      html.style.overflowY = htmlOverflow;
    };
  }, [open]);

  function handleClose() {
    setOpen(false);
    // Native dialogs restore focus; this also handles browsers where they do not.
    if (menuRef.current && menuRef.current.getClientRects().length) menuRef.current.focus();
  }

  return (
    <>
      <nav className="workspace-mobile-nav" aria-label="Navegação principal">
        {mobilePrimary.map(item => {
          const active = mobileActive(pathname, item);
          return (
            <Link key={item.path} to={base + item.path} className={`workspace-mobile-destination ${active ? "is-current" : ""}`} aria-current={active ? "page" : undefined}>
              <span className="workspace-mobile-icon"><MobileIcon name={item.icon} /></span>
              <span>{item.short || item.label}</span>
            </Link>
          );
        })}
        <button ref={menuRef} type="button" className={`workspace-mobile-destination ${moreActive || open ? "is-current" : ""}`} onClick={showMenu} aria-haspopup="dialog" aria-controls="workspace-mobile-menu" aria-expanded={open}>
          <span className="workspace-mobile-icon"><MobileIcon name="menu" /></span>
          <span>Mais</span>
        </button>
      </nav>

      <dialog ref={dialogRef} id="workspace-mobile-menu" className="workspace-mobile-menu" aria-labelledby="workspace-menu-title" onClose={handleClose} onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
        <div className="workspace-menu-panel">
          <div className="workspace-menu-heading">
            <div>
              <p>Prisma Studios</p>
              <h2 id="workspace-menu-title">Menu</h2>
            </div>
            <button type="button" ref={closeRef} onClick={closeMenu} className="workspace-menu-close" aria-label="Fechar menu"><MobileIcon name="close" /></button>
          </div>
          <div className="workspace-menu-scroll">
            {mobileGroups.map(group => (
              <section key={group.label} className="workspace-menu-group">
                <h3>{group.label}</h3>
                <div className="workspace-menu-grid">
                  {group.items.map(item => {
                    const active = mobileActive(pathname, item);
                    return (
                      <Link key={item.path} to={base + item.path} onClick={closeMenu} className={`workspace-menu-link ${active ? "is-current" : ""}`} aria-current={active ? "page" : undefined}>
                        <span className="workspace-menu-link-icon"><MobileIcon name={item.icon} /></span>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
            <button type="button" className="workspace-menu-logout" onClick={() => { closeMenu(); onLogout(); }}><MobileIcon name="logout" />Terminar sessão</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export default function WorkspaceLayout({ children, title, eyebrow, actions }) {
  const navigate = useNavigate();

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate("/tomasmondim/login", { replace: true });
  }

  return (
    <div className="workspace-shell min-h-screen bg-[#151515] text-white">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 border-r border-white/[0.07] bg-[#121212] px-4 py-6 flex-col">
        <div className="px-3 mb-8">
          <p className="text-[11px] uppercase tracking-[0.32em] text-[#B89A84]">
            Prisma Studios
          </p>
          <p className="font-semibold mt-2">Admin Workspace</p>
        </div>

        <nav className="space-y-1 min-h-0 flex-1 overflow-y-auto">
          <NavLink to={base} end className={navClass}>
            <span>◫</span>
            <span>Visão Geral</span>
          </NavLink>

          <div className="pt-5 pb-2 px-3 text-[10px] uppercase tracking-[0.22em] text-white/25">
            Ramos
          </div>

          {businessLines.map((line) => (
            <NavLink
              key={line.id}
              to={base + "/ramo/" + line.id}
              className={navClass}
            >
              <span>{line.icon}</span>
              <span>{line.name}</span>
            </NavLink>
          ))}

          <div className="pt-5 pb-2 px-3 text-[10px] uppercase tracking-[0.22em] text-white/25">
            Gestão
          </div>

          <NavLink to={base + "/trabalhos"} className={navClass}>
            <span>▣</span><span>Trabalhos</span>
          </NavLink>
          <NavLink to={base + "/clientes"} className={navClass}>
            <span>◎</span><span>Clientes</span>
          </NavLink>
          <NavLink to={base + "/equipa"} className={navClass}>
            <span>♙</span><span>Equipa</span>
          </NavLink>
          <NavLink to={base + "/tarefas"} className={navClass}>
            <span>✓</span><span>Tarefas</span>
          </NavLink>
          <NavLink to={base + "/calendario"} className={navClass}>
            <span>□</span><span>Calendário</span>
          </NavLink>
          <NavLink to={base + "/financeiro"} className={navClass}>
            <span>€</span><span>Financeiro</span>
          </NavLink>
          <NavLink to={base + "/performance"} className={navClass}>
            <span>↗</span><span>Performance</span>
          </NavLink>
          <NavLink to={base + "/conhecimento"} className={navClass}>
            <span>▥</span><span>Conhecimento</span>
          </NavLink>
          <NavLink to={base + "/playbook"} className={navClass}>
            <span>▤</span><span>Playbook</span>
          </NavLink>
        </nav>

        <div className="mt-auto shrink-0 pt-3">
          <button
            onClick={handleLogout}
            className="w-full text-left px-3 py-2.5 rounded-xl text-sm text-white/40 hover:text-white hover:bg-white/[0.04] transition"
          >
            Terminar sessão
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="workspace-header lg:sticky top-0 z-20 border-b border-white/[0.07] bg-[#151515]/90 backdrop-blur-xl">
          <div className="workspace-header-inner max-w-[1500px] mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
            <div className="workspace-page-heading min-w-0">
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#B89A84] lg:hidden">
                Prisma Studios
              </p>
              {eyebrow && (
                <p className="hidden lg:block text-[10px] uppercase tracking-[0.22em] text-white/30">
                  {eyebrow}
                </p>
              )}
              <h1 className="workspace-page-title font-semibold text-xl sm:text-2xl truncate mt-0.5">
                {title}
              </h1>
            </div>
            <div className="workspace-header-actions flex items-center gap-2">
              {actions && <div className="workspace-page-actions">{actions}</div>}
              <div className="workspace-create-action"><GlobalCreateMenu /></div>
            </div>
          </div>

        </header>

        <main className="workspace-main max-w-[1500px] mx-auto px-5 sm:px-8 py-7 sm:py-10">
          {children}
        </main>
      </div>
      <MobileNavigation onLogout={handleLogout} />
    </div>
  );
}
