export default function PageHeader({ title, subtitle, on_back, children }) {
    return (
        <header className="page_header">
            <button className="page_header_back" type="button" aria-label="로비로 돌아가기" onClick={on_back}>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M10 6L4 12L10 18M4 12H20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>돌아가기</span>
            </button>
            <div className="page_header_heading">
                <small>PASTEL MAHJONG / {subtitle}</small>
                <h1>{title}</h1>
            </div>
            {children}
        </header>
    );
}
