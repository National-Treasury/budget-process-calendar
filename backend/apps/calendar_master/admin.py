from django.contrib import admin

from .models import FinancialYear, Holiday, ProcessOwner, ProcessType


admin.site.register(FinancialYear)
admin.site.register(ProcessType)
admin.site.register(ProcessOwner)
admin.site.register(Holiday)
