from django.contrib import admin

from .models import CalendarEvent, DuplicationJob, EventHistory, RecurringEvent, SavedView


admin.site.register(CalendarEvent)
admin.site.register(RecurringEvent)
admin.site.register(DuplicationJob)
admin.site.register(SavedView)
admin.site.register(EventHistory)
