import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import RadioSm from '../RadioSm';

describe('RadioSm component', () => {
    test('renders label text', () => {
        render(<RadioSm id="r1" name="g" value="a" checked={false} label="Small Option" onChange={jest.fn()} />);
        expect(screen.getByText('Small Option')).toBeInTheDocument();
    });

    test('renders checked state', () => {
        render(<RadioSm id="r1" name="g" value="a" checked={true} label="Option A" onChange={jest.fn()} />);
        expect(screen.getByRole('radio')).toBeChecked();
    });

    test('calls onChange with value when clicked', () => {
        const handleChange = jest.fn();
        render(<RadioSm id="r1" name="g" value="yes" checked={false} label="Yes" onChange={handleChange} />);
        fireEvent.click(screen.getByRole('radio'));
        expect(handleChange).toHaveBeenCalledWith('yes');
    });

    test('applies custom className', () => {
        render(<RadioSm id="r1" name="g" value="a" checked={false} label="A" onChange={jest.fn()} className="custom" />);
        expect(screen.getByText('A').closest('label')).toHaveClass('custom');
    });
});
