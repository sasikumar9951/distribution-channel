import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Badge from '../Badge';

describe('Badge component', () => {
    test('renders badge with children', () => {
        render(<Badge>Default Badge</Badge>);
        expect(screen.getByText('Default Badge')).toBeInTheDocument();
    });

    test('renders with different colors', () => {
        const { rerender } = render(<Badge color="success">Success</Badge>);
        expect(screen.getByText('Success')).toHaveClass('bg-success-50');

        rerender(<Badge color="error" variant="solid">Error</Badge>);
        expect(screen.getByText('Error')).toHaveClass('bg-error-500');
    });

    test('renders with start and end icons', () => {
        render(
            <Badge
                startIcon={<span data-testid="start-icon">S</span>}
                endIcon={<span data-testid="end-icon">E</span>}
            >
                Icon Badge
            </Badge>
        );
        expect(screen.getByTestId('start-icon')).toBeInTheDocument();
        expect(screen.getByTestId('end-icon')).toBeInTheDocument();
    });

    test('renders with different sizes', () => {
        const { rerender } = render(<Badge size="sm">Small</Badge>);
        expect(screen.getByText('Small')).toHaveClass('text-theme-xs');

        rerender(<Badge size="md">Medium</Badge>);
        expect(screen.getByText('Medium')).toHaveClass('text-sm');
    });
});
