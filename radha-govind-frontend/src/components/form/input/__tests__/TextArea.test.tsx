import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import TextArea from '../TextArea';

describe('TextArea component', () => {
    test('renders with placeholder', () => {
        render(<TextArea placeholder="Write something..." />);
        expect(screen.getByPlaceholderText('Write something...')).toBeInTheDocument();
    });

    test('renders with value', () => {
        render(<TextArea value="Hello World" />);
        expect(screen.getByDisplayValue('Hello World')).toBeInTheDocument();
    });

    test('calls onChange handler with new value', () => {
        const handleChange = jest.fn();
        render(<TextArea onChange={handleChange} />);
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'typed text' } });
        expect(handleChange).toHaveBeenCalledWith('typed text');
    });

    test('renders hint text', () => {
        render(<TextArea hint="Max 200 characters" />);
        expect(screen.getByText('Max 200 characters')).toBeInTheDocument();
    });

    test('shows error hint color when error is true', () => {
        render(<TextArea hint="This field is required" error={true} />);
        expect(screen.getByText('This field is required')).toHaveClass('text-error-500');
    });

    test('is disabled when disabled prop is true', () => {
        render(<TextArea disabled />);
        expect(screen.getByRole('textbox')).toBeDisabled();
    });

    test('renders with custom rows', () => {
        render(<TextArea rows={5} />);
        expect(screen.getByRole('textbox')).toHaveAttribute('rows', '5');
    });
});
