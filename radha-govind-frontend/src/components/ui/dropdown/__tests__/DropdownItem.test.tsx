import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DropdownItem } from '../DropdownItem';

describe('DropdownItem component', () => {
    test('renders as button by default', () => {
        render(<DropdownItem>Click Me</DropdownItem>);
        expect(screen.getByRole('button')).toHaveTextContent('Click Me');
    });

    test('calls onClick when button is clicked', () => {
        const handleClick = jest.fn();
        render(<DropdownItem onClick={handleClick}>Action</DropdownItem>);
        fireEvent.click(screen.getByRole('button'));
        expect(handleClick).toHaveBeenCalled();
    });

    test('calls onItemClick when button is clicked', () => {
        const handleItemClick = jest.fn();
        render(<DropdownItem onItemClick={handleItemClick}>Action</DropdownItem>);
        fireEvent.click(screen.getByRole('button'));
        expect(handleItemClick).toHaveBeenCalled();
    });

    test('renders as a link when tag="a" and href is provided', () => {
        render(<DropdownItem tag="a" href="/profile">Profile</DropdownItem>);
        expect(screen.getByRole('link')).toHaveTextContent('Profile');
        expect(screen.getByRole('link')).toHaveAttribute('href', '/profile');
    });

    test('applies custom className', () => {
        render(<DropdownItem className="my-class">Item</DropdownItem>);
        expect(screen.getByRole('button')).toHaveClass('my-class');
    });
});
