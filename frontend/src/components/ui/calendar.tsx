import React from 'react'
import { cn } from '@/lib/utils'
import { format, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns'

interface CalendarProps {
  value?: Date
  onChange?: (date: Date) => void
  className?: string
  locale?: any
}

const Calendar: React.FC<CalendarProps> = ({
  value,
  onChange,
  className,
}) => {
  const [currentMonth, setCurrentMonth] = React.useState(value || new Date())

  const today = new Date()
  const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1)
  const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0)
  const startDate = new Date(startOfMonth)
  startDate.setDate(startDate.getDate() - startOfMonth.getDay())

  const days = []
  const currentDate = new Date(startDate)

  for (let i = 0; i < 42; i++) {
    days.push(new Date(currentDate))
    currentDate.setDate(currentDate.getDate() + 1)
  }

  const handlePrevMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1))
  }

  const handleNextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1))
  }

  const handleDayClick = (day: Date) => {
    onChange?.(day)
  }

  return (
    <div className={cn('p-3', className)}>
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={handlePrevMonth}
          className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md"
        >
          ←
        </button>
        <h3 className="font-semibold">
          {format(currentMonth, 'MMMM yyyy')}
        </h3>
        <button
          onClick={handleNextMonth}
          className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md"
        >
          →
        </button>
      </div>
      
      <div className="grid grid-cols-7 gap-1 mb-2">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <div key={day} className="text-center text-sm font-medium text-muted-foreground p-2">
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, index) => {
          const isCurrentMonth = isSameMonth(day, currentMonth)
          const isSelected = value && isSameDay(day, value)
          const isToday = isSameDay(day, today)

          return (
            <button
              key={index}
              onClick={() => handleDayClick(day)}
              className={cn(
                'p-2 text-sm rounded-md hover:bg-accent hover:text-accent-foreground',
                !isCurrentMonth && 'text-muted-foreground opacity-50',
                isToday && 'bg-accent text-accent-foreground font-semibold',
                isSelected && 'bg-primary text-primary-foreground hover:bg-primary/90'
              )}
            >
              {format(day, 'd')}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export { Calendar }
