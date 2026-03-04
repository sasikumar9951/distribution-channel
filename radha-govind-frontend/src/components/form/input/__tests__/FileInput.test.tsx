import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import FileInput from '../FileInput';

describe('FileInput component', () => {
    test('renders a file input', () => {
        render(<FileInput />);
        const input = document.querySelector('input[type="file"]');
        expect(input).toBeInTheDocument();
    });

    test('calls onChange when file is selected', () => {
        const handleChange = jest.fn();
        render(<FileInput onChange={handleChange} />);
        const input = document.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [] } });
        expect(handleChange).toHaveBeenCalled();
    });

    test('applies custom className', () => {
        render(<FileInput className="custom-class" />);
        const input = document.querySelector('input[type="file"]');
        expect(input).toHaveClass('custom-class');
    });
});
