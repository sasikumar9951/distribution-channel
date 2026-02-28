import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Button from '../Button';

describe('Button component', () => {
    test('renders button with children', () => {
        render(<Button>Click Me</Button>);
        expect(screen.getByRole('button', { name: 'Click Me' })).toBeInTheDocument();
    });

    test('calls onClick handler when clicked', () => {
        const handleClick = jest.fn();
        render(<Button onClick={handleClick}>Click Me</Button>);
        fireEvent.click(screen.getByRole('button', { name: 'Click Me' }));
        expect(handleClick).toHaveBeenCalledTimes(1);
    });

    test('is disabled when disabled prop is true', () => {
        render(<Button disabled>Disabled Button</Button>);
        expect(screen.getByRole('button', { name: 'Disabled Button' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Disabled Button' })).toHaveClass('cursor-not-allowed');
    });

    test('renders with different variants', () => {
        const { rerender } = render(<Button variant="primary">Primary</Button>);
        expect(screen.getByRole('button')).toHaveClass('bg-brand-500');

        rerender(<Button variant="outline">Outline</Button>);
        expect(screen.getByRole('button')).toHaveClass('bg-white');

        rerender(<Button variant="secondary">Secondary</Button>);
        expect(screen.getByRole('button')).toHaveClass('bg-white');
    });

    test('renders with start and end icons', () => {
        render(
            <Button
                startIcon={<span data-testid="start-icon">S</span>}
                endIcon={<span data-testid="end-icon">E</span>}
            >
                Icon Button
            </Button>
        );
        expect(screen.getByTestId('start-icon')).toBeInTheDocument();
        expect(screen.getByTestId('end-icon')).toBeInTheDocument();
    });
});
