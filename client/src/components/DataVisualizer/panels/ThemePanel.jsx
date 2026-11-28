/**
 * ThemePanel — Color palette, background tonal adjustments, font, text size, border.
 * Tab: "Theme" — "How does it look?"
 */
import { memo } from 'react';
import { LuExternalLink } from 'react-icons/lu';
import { Section, Toggle, SelectField, SliderField, SimpleColorPicker, panelStyles } from './shared';
import { COLOR_PALETTES, FONT_OPTIONS, BACKGROUND_TONES, PALETTE_PURPOSE, LAYOUT_MODES } from '../constants';
import { openSterling } from '../StoryFlowGuide';

const PalettePreview = memo(({ colors, isActive, onClick }) => (
    <div
        onClick={onClick}
        style={{
            display: 'flex', gap: '2px', padding: '4px 6px',
            cursor: 'pointer', borderRadius: '6px',
            border: isActive ? '2px solid var(--accent-color-user)' : '1px solid var(--border-color)',
            background: isActive ? 'var(--accent-subtle)' : 'transparent',
            transition: 'all 0.15s',
        }}
        className={isActive ? '' : 'dv-palette-preview'}
    >
        {colors.slice(0, 8).map((c, i) => (
            <div key={i} style={{
                width: '14px', height: '14px', borderRadius: '4px',
                backgroundColor: c, flexShrink: 0,
            }} />
        ))}
    </div>
));
PalettePreview.displayName = 'PalettePreview';

const ThemePanel = memo(({ state, setField, activeColors, seriesKeys, donutData }) => {
    const { colorTheme, brandColors, backgroundTone, customBgColor, borderStyle, borderColor,
        fontFamily, textScale, seriesConfig, chartType,
        fillStyle = 'gradient', cardStyle = {}, layout } = state;

    /* La tarta comparte renderizador con el anillo, así que sus controles de
       ETIQUETA le aplican igual. Solo el grosor y la cifra del centro son del
       anillo: una tarta no tiene hueco donde ponerlos. */
    const esCircular = chartType === 'donut' || chartType === 'pie';
    const isDonut = esCircular;                  // etiquetas, segmentos, colores por categoría
    const soloAnillo = chartType === 'donut';    // grosor y cifra del centro

    // Group palettes by category for display
    const paletteGroups = [
        { label: 'Modern', keys: ['default', 'vivid', 'neon'] },
        { label: 'Qualitative', keys: ['set1', 'set2', 'pastel', 'dark2'] },
        { label: 'Sequential', keys: ['blues', 'greens', 'reds', 'purples', 'ylorbr'] },
        { label: 'Diverging', keys: ['spectral', 'rdylbu', 'rdylgn', 'piyg'] },
        { label: 'Brand', keys: ['ocean', 'sunset', 'corporate'] },
        // Editorial palette system from Sterling (MIT) © La Matemaga —
        // https://github.com/LaMatemaga/sterling
        {
            label: 'Sterling · by La Matemaga',
            title: 'Editorial palette system from Sterling, by La Matemaga (MIT). Click to open the repo. Categoricals calibrated for light and dark surfaces; diverging reads violet=positive, teal=negative.',
            purpose: 'Editorial system — categorical, sequential, diverging & heat.',
            credit: true,
            keys: ['sterling', 'sterlingDark', 'sterlingSequential', 'sterlingDiverging', 'sterlingHeat'],
        },
    ].map(g => ({ ...g, purpose: g.purpose ?? PALETTE_PURPOSE[g.label] }));

    return (
        <>
            {/* ── Color Palette ── */}
            <Section title="Color palette">
                <div style={{ maxHeight: '200px', overflowY: 'auto', paddingRight: '4px' }}>
                    {Array.isArray(brandColors) && brandColors.length > 0 && (
                        <div style={{ marginBottom: '8px' }}>
                            <span title="The palette of this project's brand" style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.3px' }}>
                                Brand
                            </span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                                <PalettePreview
                                    colors={brandColors}
                                    isActive={colorTheme === 'brand'}
                                    onClick={() => setField('colorTheme', 'brand')}
                                />
                            </div>
                        </div>
                    )}
                    {paletteGroups.map(group => (
                        <div key={group.label} style={{ marginBottom: '8px' }}>
                            {group.credit ? (
                                <a
                                    href="https://github.com/LaMatemaga/sterling"
                                    onClick={openSterling}
                                    title={group.title}
                                    style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--accent-color-user)', letterSpacing: '0.3px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                                >
                                    {group.label}
                                    <LuExternalLink size={12} />
                                </a>
                            ) : (
                                <span
                                    title={group.title || group.purpose}
                                    style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.3px' }}
                                >
                                    {group.label}
                                </span>
                            )}
                            {group.purpose && (
                                <div style={{ fontSize: '11px', color: 'var(--text-tertiary, var(--text-muted))', marginTop: '1px', lineHeight: 1.3 }}>
                                    {group.purpose}
                                </div>
                            )}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                                {group.keys.filter(k => COLOR_PALETTES[k]).map(key => (
                                    <PalettePreview
                                        key={key}
                                        colors={COLOR_PALETTES[key]}
                                        isActive={colorTheme === key}
                                        onClick={() => setField('colorTheme', key)}
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </Section>

            {/* ── Series Colors ── */}
            <Section title="Series: colors & names">
                {isDonut ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px' }}>
                        {(donutData || []).map((d, i) => {
                            const key = d[state.xAxisKey];
                            const color = seriesConfig[key]?.color || activeColors[i % activeColors.length];
                            return (
                                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <SimpleColorPicker
                                        color={color}
                                        swatches={activeColors}
                                        onChange={val => setField('seriesConfig', {
                                            ...seriesConfig, [key]: { ...seriesConfig[key], color: val }
                                        })}
                                    />
                                    <span style={{
                                        fontSize: '11px', color: 'var(--text-secondary)',
                                        textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap'
                                    }} title={key}>{key}</span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <>
                        {(seriesKeys || []).map((key, i) => {
                            const cfg = seriesConfig[key] || {};
                            const currentColor = cfg.color || activeColors[i % activeColors.length];
                            const currentStyle = cfg.style || 'solid';

                            return (
                                <div key={key} style={{ marginBottom: '8px' }}>
                                    <label style={{
                                        display: 'block', fontSize: '11px', color: 'var(--text-secondary)',
                                        marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                    }}>{key}</label>
                                    <div style={{ display: 'flex', gap: '4px' }}>
                                        <SimpleColorPicker
                                            color={currentColor}
                                            swatches={activeColors}
                                            onChange={val => setField('seriesConfig', {
                                                ...seriesConfig, [key]: { ...seriesConfig[key], color: val }
                                            })}
                                        />
                                        <input type="text" placeholder="Name in the legend" defaultValue={cfg.label || ''}
                                            key={`${key}-${cfg.label || ''}`}
                                            onBlur={e => setField('seriesConfig', { ...seriesConfig, [key]: { ...seriesConfig[key], label: e.target.value.trim() || undefined } })}
                                            style={{ ...panelStyles.input, flex: 2 }} />
                                        {(chartType === 'line' || chartType === 'combo') && (
                                            <select
                                                value={currentStyle}
                                                onChange={e => setField('seriesConfig', {
                                                    ...seriesConfig, [key]: { ...seriesConfig[key], style: e.target.value }
                                                })}
                                                style={{
                                                    flex: 1, backgroundColor: 'var(--input-bg)',
                                                    color: 'var(--text-active)', border: '1px solid var(--border-color)',
                                                    fontSize: '11px', borderRadius: '4px',
                                                }}
                                            >
                                                <option value="solid">Solid</option>
                                                <option value="dashed">Dashed</option>
                                                <option value="dotted">Dotted</option>
                                            </select>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </>
                )}
            </Section>


            {/* ── Fill ── */}
            {(chartType === 'line' || chartType === 'area') && (
                <Section title="Fill">
                    <SelectField
                        label="Area fill"
                        value={fillStyle}
                        onChange={v => setField('fillStyle', v)}
                    >
                        <option value="gradient">Gradient (fade out)</option>
                        <option value="solid">Solid</option>
                    </SelectField>
                </Section>
            )}

            {/* ── Font & Text ── */}
            <Section title="Typography">
                <SelectField
                    label="Font family"
                    value={fontFamily}
                    onChange={v => setField('fontFamily', v)}
                    options={FONT_OPTIONS}
                    style={{ marginBottom: '8px' }}
                />
                <SliderField
                    label="Text size scale"
                    value={textScale * 100}
                    min={75} max={200}
                    onChange={v => setField('textScale', v / 100)}
                    suffix="%"
                />
            </Section>



            {/* ── Card ── */}
            <Section title="Card">
                <SelectField
                    label="Layout"
                    value={layout || 'stacked'}
                    onChange={v => setField('layout', v)}
                    options={LAYOUT_MODES}
                    style={{ marginBottom: '8px' }}
                />
                <SelectField
                    label="Background"
                    value={backgroundTone}
                    onChange={v => setField('backgroundTone', v)}
                    options={BACKGROUND_TONES}
                    style={{ marginBottom: '8px' }}
                />
                {backgroundTone === 'custom' && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <SimpleColorPicker
                            color={customBgColor || 'var(--surface-base)'}
                            onChange={v => setField('customBgColor', v)}
                        />
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Custom background</span>
                    </div>
                )}
            
                <Toggle label="Drop shadow" checked={!!cardStyle.shadow}
                    onChange={v => setField('cardStyle', { ...cardStyle, shadow: v })} />
                <SliderField
                    label="Corner radius"
                    value={cardStyle.radius ?? 8}
                    min={0} max={28}
                    onChange={v => setField('cardStyle', { ...cardStyle, radius: v })}
                    suffix="px"
                />
                <Toggle label="Gradient background" checked={!!cardStyle.gradient}
                    onChange={v => setField('cardStyle', { ...cardStyle, gradient: v })} />
                {cardStyle.gradient && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
                        <SimpleColorPicker
                            color={cardStyle.gradientFrom || '#1e1f29'}
                            onChange={v => setField('cardStyle', { ...cardStyle, gradientFrom: v })}
                        />
                        <SimpleColorPicker
                            color={cardStyle.gradientTo || '#0f1015'}
                            onChange={v => setField('cardStyle', { ...cardStyle, gradientTo: v })}
                        />
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>From → To</span>
                    </div>
                )}
                <div style={{ height: '8px' }} />
                <SelectField
                    label="Border"
                    value={borderStyle}
                    onChange={v => setField('borderStyle', v)}
                    style={{ marginBottom: '8px' }}
                >
                    <option value="none">None</option>
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="subtle">Subtle</option>
                </SelectField>
                {borderStyle !== 'none' && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <SimpleColorPicker
                            color={borderColor || 'var(--border-color)'}
                            onChange={v => setField('borderColor', v)}
                        />
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Border color</span>
                    </div>
                )}
                        </Section>
        </>
    );
});

ThemePanel.displayName = 'ThemePanel';

export default ThemePanel;
