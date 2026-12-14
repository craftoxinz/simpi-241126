import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import { cn } from '@/lib/utils';

export type ChartConfig = {
    [k in string]: {
        label?: React.ReactNode;
        color?: string;
    };
};

type ChartContextProps = {
    config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
    const context = React.useContext(ChartContext);

    if (!context) {
        throw new Error('useChart must be used within a <ChartContainer />');
    }

    return context;
}

function ChartContainer({
    id,
    className,
    children,
    config,
    ...props
}: React.ComponentProps<'div'> & {
    config: ChartConfig;
    children: React.ComponentProps<
        typeof RechartsPrimitive.ResponsiveContainer
    >['children'];
}) {
    const uniqueId = React.useId();
    const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`;

    const style = React.useMemo(() => {
        const cssVars: Record<string, string> = {};
        for (const [key, item] of Object.entries(config)) {
            if (item.color) {
                cssVars[`--color-${key}`] = item.color;
            }
        }
        return cssVars as React.CSSProperties;
    }, [config]);

    return (
        <ChartContext.Provider value={{ config }}>
            <div
                data-slot="chart"
                data-chart={chartId}
                style={style}
                className={cn(
                    "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted/60 [&_.recharts-surface]:outline-none",
                    className,
                )}
                {...props}
            >
                <RechartsPrimitive.ResponsiveContainer>
                    {children}
                </RechartsPrimitive.ResponsiveContainer>
            </div>
        </ChartContext.Provider>
    );
}

const ChartTooltip = RechartsPrimitive.Tooltip;

interface TooltipPayloadItem {
    name?: string;
    dataKey?: string | number;
    value?: number | string;
    color?: string;
}

function ChartTooltipContent({
    active,
    payload,
    label,
    className,
    valueFormatter,
}: {
    active?: boolean;
    payload?: TooltipPayloadItem[];
    label?: string;
    className?: string;
    valueFormatter?: (value: number) => string;
}) {
    const { config } = useChart();

    if (!active || !payload?.length) {
        return null;
    }

    return (
        <div
            className={cn(
                'grid min-w-44 gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-2 text-xs shadow-md',
                className,
            )}
        >
            {label && <div className="font-medium text-foreground">{label}</div>}
            <div className="grid gap-1">
                {payload.map((item, index) => {
                    const key = String(item.dataKey ?? item.name ?? index);
                    const itemConfig = config[key];
                    const numericValue = Number(item.value ?? 0);

                    return (
                        <div
                            key={key}
                            className="flex items-center justify-between gap-4"
                        >
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <span
                                    className="size-2 shrink-0 rounded-[2px]"
                                    style={{
                                        backgroundColor:
                                            item.color ?? itemConfig?.color,
                                    }}
                                />
                                <span>{itemConfig?.label ?? item.name}</span>
                            </div>
                            <span className="font-medium text-foreground tabular-nums">
                                {valueFormatter
                                    ? valueFormatter(numericValue)
                                    : numericValue.toLocaleString('id-ID')}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
