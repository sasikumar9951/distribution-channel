import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Switch from '../Switch';

describe('Switch component', () => {
    test('renders label', () => {
        render(<Switch label="Enable Notifications" />);
        expect(screen.getByText('Enable Notifications')).toBeInTheDocument();
    });

    test('starts unchecked by default', () => {
        render(<Switch label="Toggle" />);
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    test('starts checked when defaultChecked is true', () => {
        render(<Switch label="Toggle" defaultChecked={true} />);
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    });

    test('toggles state on click', () => {
        render(<Switch label="Toggle" />);
        const btn = screen.getByRole('switch');
        fireEvent.click(btn);
        expect(btn).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(btn);
        expect(btn).toHaveAttribute('aria-checked', 'false');
    });

    test('calls onChange with new value on toggle', () => {
        const handleChange = jest.fn();
        render(<Switch label="Toggle" onChange={handleChange} />);
        fireEvent.click(screen.getByRole('switch'));
        expect(handleChange).toHaveBeenCalledWith(true);
    });

    test('does not toggle when disabled', () => {
        const handleChange = jest.fn();
        render(<Switch label="Toggle" disabled onChange={handleChange} />);
        fireEvent.click(screen.getByRole('switch'));
        expect(handleChange).not.toHaveBeenCalled();
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    test('renders with gray color variant', () => {
        const { container } = render(<Switch label="Toggle" color="gray" defaultChecked={true} />);
        expect(container).toBeInTheDocument();
    });
});
