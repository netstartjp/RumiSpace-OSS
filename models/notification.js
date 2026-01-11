const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const Notification = sequelize.define('Notification', {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        actor_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        type: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: {
                isIn: [['comment', 'reply', 'reaction']],
            },
        },
        reaction_emoji: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        post_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        comment_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        is_read: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        }
    }, {
        tableName: 'notifications',
        timestamps: true,
    });

    return Notification;
};
