import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Input from '../InputField';

describe('Input component', () => {
    test('renders input field with placeholder', () => {
        render(<Input placeholder="Enter text" />);
        expect(screen.getByPlaceholderText('Enter text')).toBeInTheDocument();
    });

    test('accepts and reflects value updates', () => {
        const handleChange = jest.fn();
        render(<Input value="Test" onChange={handleChange} />);
        const input = screen.getByDisplayValue('Test');
        expect(input).toBeInTheDocument();
    });

    test('renders hint text when provided', () => {
        render(<Input hint="This is a hint" />);
        expect(screen.getByText('This is a hint')).toBeInTheDocument();
    });

    test('is disabled when disabled prop is true', () => {
        render(<Input disabled placeholder="disabled" />);
        expect(screen.getByPlaceholderText('disabled')).toBeDisabled();
    });

    test('shows error styles when error prop is true', () => {
        render(<Input error hint="Error occurred" />);
        const hint = screen.getByText('Error occurred');
        expect(hint).toHaveClass('text-error-500');
    });

    test('shows success styles when success prop is true', () => {
        render(<Input success hint="Looks good!" />);
        const hint = screen.getByText('Looks good!');
        expect(hint).toHaveClass('text-success-500');
    });

    test('renders number input', () => {
        render(<Input type="number" id="num-input" />);
        expect(document.getElementById('num-input')).toHaveAttribute('type', 'number');
    });
});
