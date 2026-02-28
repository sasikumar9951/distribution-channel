import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Select from '../Select';

const mockOptions = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'cherry', label: 'Cherry' },
];

describe('Select component', () => {
    test('renders placeholder option', () => {
        render(<Select options={mockOptions} placeholder="Choose a fruit" />);
        expect(screen.getByText('Choose a fruit')).toBeInTheDocument();
    });

    test('renders all options', () => {
        render(<Select options={mockOptions} />);
        expect(screen.getByText('Apple')).toBeInTheDocument();
        expect(screen.getByText('Banana')).toBeInTheDocument();
        expect(screen.getByText('Cherry')).toBeInTheDocument();
    });

    test('calls onChange when selection changes', () => {
        const handleChange = jest.fn();
        render(<Select options={mockOptions} onChange={handleChange} />);
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'banana' } });
        expect(handleChange).toHaveBeenCalled();
    });

    test('renders with defaultValue', () => {
        render(<Select options={mockOptions} defaultValue="apple" />);
        expect(screen.getByRole('combobox')).toHaveValue('apple');
    });

    test('renders with controlled value', () => {
        render(<Select options={mockOptions} value="cherry" />);
        expect(screen.getByRole('combobox')).toHaveValue('cherry');
    });

    test('renders children when no options array provided', () => {
        render(
            <Select>
                <option value="x">Custom Option</option>
            </Select>
        );
        expect(screen.getByText('Custom Option')).toBeInTheDocument();
    });
});
