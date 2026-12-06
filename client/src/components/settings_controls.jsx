import "../styles/components/hall_switch.scss";

export function SettingsCard({ title, description, children }) {
    return (
        <article className="stellar_setting_card">
            <div className="stellar_setting_copy">
                <strong>{title}</strong>
                {description && <p>{description}</p>}
            </div>
            <div className="stellar_setting_control">{children}</div>
        </article>
    );
}

export function SettingsSwitch({ label, checked, on_change }) {
    return (
        <label className="hall_state_switch" data-feedback>
            <input type="checkbox" role="switch" aria-label={label} checked={Boolean(checked)} onChange={on_change} />
            <span className="hall_state_switch_track" aria-hidden="true"><i /></span>
        </label>
    );
}

export function SettingsVolume({ id, title, value, on_change, enabled, on_toggle, toggle_label }) {
    return (
        <article className={on_toggle ? "stellar_setting_card stellar_volume_card battle_audio_channel" : "stellar_setting_card stellar_volume_card"}>
            {on_toggle ? (
                <div className="battle_audio_caption">
                    <label htmlFor={id}>{title}<span className="battle_audio_suffix"> 음량</span></label>
                    <output htmlFor={id}>{value}%</output>
                    <SettingsSwitch label={toggle_label || title} checked={enabled} on_change={on_toggle} />
                </div>
            ) : (
                <label htmlFor={id}>{title}<output>{value}%</output></label>
            )}
            <input
                id={id}
                className="stellar_volume_slider"
                type="range"
                min="0"
                max="100"
                value={value}
                aria-valuetext={`${value}%`}
                style={{ "--volume_level": `${value}%` }}
                onChange={(event) => on_change(Number(event.target.value))}
            />
        </article>
    );
}
