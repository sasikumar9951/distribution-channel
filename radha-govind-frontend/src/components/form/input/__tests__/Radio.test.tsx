import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Radio from '../Radio';

describe('Radio component', () => {
    test('renders label', () => {
        const handleChange = jest.fn();
        render(<Radio id="r1" name="group" value="a" checked={false} label="Option A" onChange={handleChange} />);
        expect(screen.getByText('Option A')).toBeInTheDocument();
    });

    test('renders checked when checked prop is true', () => {
        const handleChange = jest.fn();
        render(<Radio id="r1" name="group" value="a" checked={true} label="Option A" onChange={handleChange} />);
        expect(screen.getByRole('radio')).toBeChecked();
    });

    test('calls onChange with value when clicked', () => {
        const handleChange = jest.fn();
        render(<Radio id="r1" name="group" value="yes" checked={false} label="Yes" onChange={handleChange} />);
        fireEvent.click(screen.getByRole('radio'));
        expect(handleChange).toHaveBeenCalledWith('yes');
    });

    test('does not call onChange when disabled', () => {
        const handleChange = jest.fn();
        render(<Radio id="r1" name="group" value="yes" checked={false} label="Yes" onChange={handleChange} disabled />);
        fireEvent.click(screen.getByRole('radio'));
        expect(handleChange).not.toHaveBeenCalled();
    });

    test('is disabled when disabled prop is true', () => {
        const handleChange = jest.fn();
        render(<Radio id="r1" name="group" value="yes" checked={false} label="Yes" onChange={handleChange} disabled />);
        expect(screen.getByRole('radio')).toBeDisabled();
    });
});
