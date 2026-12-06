import { UiButton } from "./ui_controls";

export default function PageHeader({ title, on_back, children, hide_back = false, centered = false }) {
    return (
        <header className={centered ? "page_header game_scene_header page_header_centered" : "page_header game_scene_header"}>
            <div className="page_header_context">
                {!hide_back && (
                    <UiButton ui_kind="bare_icon" className="page_header_back" type="button" aria-label="로비로 돌아가기" onClick={on_back}>
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M10 6L4 12L10 18M4 12H20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>로비</span>
                    </UiButton>
                )}
                <div className="page_header_heading">
                    <h1><span aria-hidden="true">✦</span>{title}</h1>
                </div>
            </div>
            {children && <div className="page_header_tools">{children}</div>}
        </header>
    );
}
