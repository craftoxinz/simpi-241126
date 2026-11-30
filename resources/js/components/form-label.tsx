import type { ComponentProps } from 'react';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';

type FormLabelProps = ComponentProps<typeof Label> & {
    required?: boolean;
    optional?: boolean;
};

export function FormLabel({
    children,
    required = false,
    optional = false,
    ...props
}: FormLabelProps) {
    return (
        <Label {...props}>
            {children}
            {required && (
                <span aria-hidden="true" className="text-destructive">
                    *
                </span>
            )}
            {optional && (
                <Badge
                    variant="secondary"
                    className="font-normal text-muted-foreground"
                >
                    Opsional
                </Badge>
            )}
        </Label>
    );
}
