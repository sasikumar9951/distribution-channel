import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Dropdown } from '../Dropdown';

describe('Dropdown component', () => {
    test('renders children when isOpen is true', () => {
        render(
            <Dropdown isOpen={true} onClose={jest.fn()}>
                <span>Menu Item</span>
            </Dropdown>
        );
        expect(screen.getByText('Menu Item')).toBeInTheDocument();
    });

    test('does not render when isOpen is false', () => {
        render(
            <Dropdown isOpen={false} onClose={jest.fn()}>
                <span>Menu Item</span>
            </Dropdown>
        );
        expect(screen.queryByText('Menu Item')).not.toBeInTheDocument();
    });

    test('calls onClose when clicking outside', () => {
        const onClose = jest.fn();
        render(
            <div>
                <Dropdown isOpen={true} onClose={onClose}>
                    <span>Menu Item</span>
                </Dropdown>
                <button data-testid="outside">Outside</button>
            </div>
        );
        fireEvent.mouseDown(screen.getByTestId('outside'));
        expect(onClose).toHaveBeenCalled();
    });

    test('applies custom className', () => {
        const { container } = render(
            <Dropdown isOpen={true} onClose={jest.fn()} className="custom-dd">
                <span>Item</span>
            </Dropdown>
        );
        expect(container.firstChild).toHaveClass('custom-dd');
    });
});
