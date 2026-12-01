export function dialog_backdrop(on_close) {
    return (event) => {
        const dialog = event.currentTarget;
        if (event.target !== dialog || event.detail === 0) return;
        const rect = dialog.getBoundingClientRect();
        if (event.clientX >= rect.left && event.clientX <= rect.right &&
            event.clientY >= rect.top && event.clientY <= rect.bottom) return;
        event.stopPropagation();
        if (on_close) {
            on_close();
        } else {
            dialog.close();
        }
    };
}
