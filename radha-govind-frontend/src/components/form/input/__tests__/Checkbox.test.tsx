import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Checkbox from '../Checkbox';

describe('Checkbox component', () => {
    test('renders unchecked by default', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={false} onChange={handleChange} label="Accept" />);
        expect(screen.getByRole('checkbox')).not.toBeChecked();
    });

    test('renders checked when checked prop is true', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={true} onChange={handleChange} label="Accept" />);
        expect(screen.getByRole('checkbox')).toBeChecked();
    });

    test('renders label text', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={false} onChange={handleChange} label="I agree" />);
        expect(screen.getByText('I agree')).toBeInTheDocument();
    });

    test('calls onChange when clicked', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={false} onChange={handleChange} label="Click Me" />);
        fireEvent.click(screen.getByRole('checkbox'));
        expect(handleChange).toHaveBeenCalledWith(true);
    });

    test('is disabled when disabled prop is true', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={false} onChange={handleChange} disabled />);
        expect(screen.getByRole('checkbox')).toBeDisabled();
    });

    test('does not render label when label prop is not provided', () => {
        const handleChange = jest.fn();
        render(<Checkbox checked={false} onChange={handleChange} />);
        expect(screen.queryByRole('label')).not.toBeInTheDocument();
    });
});
