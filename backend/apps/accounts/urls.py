from django.urls import path

from .views import LoginView, MeView, RefreshView, UserDetailView, UserListView, WindowsLoginView


urlpatterns = [
    path("login", LoginView.as_view(), name="login"),
    path("refresh", RefreshView.as_view(), name="refresh"),
    path("me", MeView.as_view(), name="me"),
    path("users", UserListView.as_view(), name="users"),
    path("users/<int:pk>", UserDetailView.as_view(), name="user-detail"),
    path("windows-login", WindowsLoginView.as_view(), name="windows-login"),
]
