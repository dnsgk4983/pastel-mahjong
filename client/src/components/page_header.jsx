import { UiButton } from "./ui_controls";
import "../styles/components/_shared_page_header.scss";

export default function PageHeader({ title, on_back, children, hide_back = false }) {
    return (
        <header className="page_header shared_page_header">
            {!hide_back && (
                <UiButton ui_kind="surface" className="page_header_back" type="button" aria-label="돌아가기" onClick={on_back}>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M10 6L4 12L10 18M4 12H20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </UiButton>
            )}
            <div className="page_header_heading">
                <h1>{title}</h1>
            </div>
            {children}
        </header>
    );
}
